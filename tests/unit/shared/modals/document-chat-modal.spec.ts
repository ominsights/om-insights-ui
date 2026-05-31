import { TestBed, ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DocumentChatModalComponent } from '../../../../src/app/shared/components/modals/document-chat-modal/document-chat-modal.component';
import { AuthService } from '../../../../src/app/core/services/auth.service';
import { QueryService } from '../../../../src/app/core/services/query.service';
import { SessionService } from '../../../../src/app/core/services/session.service';
import { QueryResponse } from '../../../../src/app/core/models/tool.model';
import { ChatSession } from '../../../../src/app/core/services/session.service';
import { FakeAuthService } from '../../support/fakes/fake-auth-service';
import { chatSession } from '../../support/builders/chat-session-builders';

describe('DocumentChatModalComponent visible document chat flow', () => {
  let fixture: ComponentFixture<DocumentChatModalComponent>;
  let component: DocumentChatModalComponent;
  let queryService: {
    executeQuery: ReturnType<typeof vi.fn>;
    normalizeResponse: ReturnType<typeof vi.fn>;
    normalizeError: ReturnType<typeof vi.fn>;
  };
  let sessionService: {
    getDocumentSession: ReturnType<typeof vi.fn>;
    deleteSession: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    queryService = {
      executeQuery: vi.fn(() => of(successResponse())),
      normalizeResponse: vi.fn((response: QueryResponse) => ({
        response: response.data.response,
        toolsUsed: response.data.tools_used || [],
        selectedTools: ['document_search'],
        sources: response.data.sources || [],
        responseMode: response.data.response_mode || 'auto',
        executionWarnings: response.data.execution_warnings || [],
        requestId: response.data.request_id,
        traceId: response.data.trace_id,
        sessionId: response.data.session_id,
        activeContext: response.data.active_context,
        scopeRevision: response.data.scope_revision,
      })),
      normalizeError: vi.fn(() => ({ message: 'Something went wrong' })),
    };
    sessionService = {
      getDocumentSession: vi.fn(() => of(null)),
      deleteSession: vi.fn(() => of(true)),
    };

    await TestBed.configureTestingModule({
      imports: [DocumentChatModalComponent],
      providers: [
        { provide: AuthService, useClass: FakeAuthService },
        { provide: QueryService, useValue: queryService },
        { provide: SessionService, useValue: sessionService },
      ],
    }).compileComponents();
  });

  it('loads prior document history and sends a visible document-scoped query payload', async () => {
    sessionService.getDocumentSession.mockReturnValue(of(documentSession()));
    createComponent();

    expect(textContent()).toContain('Earlier question');
    expect(textContent()).toContain('Prior answer from this document');
    expect(textContent()).toContain('Answers are scoped to this document only');
    expect(textContent()).toContain('Used: document_search');
    expect(textContent()).toContain('Sources: Order Agreement.pdf • clause 4');

    typeIntoComposer('What risks should I notice?');
    clickSend();

    expect(queryService.executeQuery).toHaveBeenCalledTimes(1);
    const [businessId, query, options] = queryService.executeQuery.mock.calls[0];
    expect(businessId).toBe('business_1');
    expect(query).toBe('What risks should I notice?');
    expect(options).toMatchObject({
      session_id: 'session_doc_1',
      client_session_id: undefined,
      selected_context: {
        action: 'replace',
        mode: 'documents',
        documents: { ids: ['doc_1'] },
        origin: 'document_chat',
        expected_scope_revision: 2,
      },
      selected_tools: ['document_search'],
    });
  });

  it('blocks new visible submits while clear chat is in-flight and rolls back on delete failure', async () => {
    const deleteResult = new Subject<boolean>();
    sessionService.getDocumentSession.mockReturnValue(of(documentSession()));
    sessionService.deleteSession.mockReturnValue(deleteResult.asObservable());
    createComponent();

    clickClearChat();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.isClearing()).toBe(true);
    expect(component.messages()).toEqual([]);
    expect(composer().disabled).toBe(true);
    expect(suggestedPromptButtons().every(button => button.disabled)).toBe(true);

    component.queryText = 'Question during clear';
    component.onSubmit();
    expect(queryService.executeQuery).not.toHaveBeenCalled();

    deleteResult.next(false);
    deleteResult.complete();
    fixture.detectChanges();

    expect(component.isClearing()).toBe(false);
    expect(component.messages().map(message => message.content)).toEqual([
      'Earlier question',
      'Prior answer from this document',
    ]);
    expect(textContent()).toContain('Could not clear this chat. Please try again.');
  });

  it('clears the modal on terminal deleted session errors without displaying a ghost answer', async () => {
    const backendError = { status: 410, error: { detail: { code: 'SESSION_DELETED' } } };
    queryService.executeQuery.mockReturnValue(throwError(() => backendError));
    queryService.normalizeError.mockReturnValue({
      code: 'SESSION_DELETED',
      message: 'This document chat was deleted in another tab.',
    });
    createComponent();

    typeIntoComposer('Summarize this document');
    clickSend();
    fixture.detectChanges();

    expect(component.messages()).toEqual([]);
    expect(textContent()).toContain('This document chat was deleted in another tab.');
    expect(textContent()).not.toContain('Searching document...');
    expect(textContent()).not.toContain('Ghost answer');
  });

  it('submits visible prompt and keyboard shortcuts but ignores composing Enter', async () => {
    createComponent();

    suggestedPromptButtons()[0].click();
    fixture.detectChanges();
    expect(queryService.executeQuery).toHaveBeenCalledWith(
      'business_1',
      'Summarize the key points of this document',
      expect.objectContaining({
        client_session_id: expect.stringMatching(/^local_doc_/),
        session_id: undefined,
      }),
    );

    queryService.executeQuery.mockClear();
    component.queryText = 'Draft while IME is composing';
    const composingEvent = keyEvent('Enter', { isComposing: true });
    component.onKeydown(composingEvent as unknown as Event);
    expect(composingEvent.preventDefault).not.toHaveBeenCalled();
    expect(queryService.executeQuery).not.toHaveBeenCalled();

    component.queryText = 'Shortcut question';
    const enterEvent = keyEvent('Enter');
    component.onKeydown(enterEvent as unknown as Event);
    expect(enterEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(queryService.executeQuery).toHaveBeenCalledWith(
      'business_1',
      'Shortcut question',
      expect.objectContaining({ selected_tools: ['document_search'] }),
    );
  });

  function createComponent(): void {
    fixture = TestBed.createComponent(DocumentChatModalComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('documentId', 'doc_1');
    fixture.componentRef.setInput('documentName', 'Order Agreement.pdf');
    fixture.detectChanges();
  }

  function typeIntoComposer(value: string): void {
    const input = composer();
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function clickSend(): void {
    const send = fixture.nativeElement.querySelector('button[aria-label="Send message"]') as HTMLButtonElement | null;
    expect(send).toBeTruthy();
    send!.click();
    fixture.detectChanges();
  }

  function clickClearChat(): void {
    const clear = fixture.nativeElement.querySelector('button[aria-label="Clear chat history"]') as HTMLButtonElement | null;
    expect(clear).toBeTruthy();
    clear!.click();
  }

  function composer(): HTMLTextAreaElement {
    const input = fixture.nativeElement.querySelector('textarea[aria-label="Ask a question about this document"]') as HTMLTextAreaElement | null;
    expect(input).toBeTruthy();
    return input!;
  }

  function suggestedPromptButtons(): HTMLButtonElement[] {
    return fixture.debugElement
      .queryAll(By.css('button'))
      .map(debugElement => debugElement.nativeElement as HTMLButtonElement)
      .filter(button => button.textContent?.includes('Summarize the key points') || button.textContent?.includes('main risks'));
  }

  function textContent(): string {
    return (fixture.nativeElement.textContent || '').replace(/\s+/g, ' ').trim();
  }
});

function keyEvent(
  key: string,
  options: Partial<Pick<KeyboardEvent, 'ctrlKey' | 'metaKey' | 'shiftKey' | 'isComposing'>> = {},
): Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'isComposing' | 'preventDefault'> {
  return {
    key,
    ctrlKey: options.ctrlKey ?? false,
    metaKey: options.metaKey ?? false,
    shiftKey: options.shiftKey ?? false,
    isComposing: options.isComposing ?? false,
    preventDefault: vi.fn(),
  };
}

function documentSession(): ChatSession {
  return chatSession({
    id: 'session_doc_1',
    title: 'Order Agreement.pdf',
    surface: 'document_chat',
    documentId: 'doc_1',
    scopeRevision: 2,
    activeContext: { mode: 'documents', revision: 2, documents: { ids: ['doc_1'] } },
    messages: [
      {
        id: 'user_1',
        role: 'user',
        content: 'Earlier question',
        timestamp: new Date('2026-05-30T10:00:00Z'),
      },
      {
        id: 'assistant_1',
        role: 'assistant',
        content: 'Prior answer from this document',
        timestamp: new Date('2026-05-30T10:00:01Z'),
        toolUsed: 'document_search',
        sources: [
          {
            kind: 'document',
            source_id: 'doc_1',
            label: 'Order Agreement.pdf',
            tool: 'document_search',
            locator: 'clause 4',
          },
        ],
      },
    ],
  });
}

function successResponse(): QueryResponse {
  return {
    success: true,
    data: {
      response: 'Ghost answer should only show on success',
      response_mode: 'detailed',
      tools_used: ['document_search'],
      sources: [],
      execution_warnings: [],
      session_id: 'session_doc_1',
      active_context: { mode: 'documents', revision: 3, documents: { ids: ['doc_1'] } },
      scope_revision: 3,
      request_id: 'req_doc_1',
      trace_id: 'trace_doc_1',
    },
  };
}
