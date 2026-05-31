import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BusinessService } from '../../../../src/app/core/services/business.service';
import { AuthService } from '../../../../src/app/core/services/auth.service';
import { IdentityScopeService } from '../../../../src/app/core/services/identity-scope.service';
import { KnowledgeBaseService } from '../../../../src/app/core/services/knowledge-base.service';
import { QueryService } from '../../../../src/app/core/services/query.service';
import { RecordScopeApiService } from '../../../../src/app/core/services/record-scope-api.service';
import { SessionService, ChatSession } from '../../../../src/app/core/services/session.service';
import { ToolService } from '../../../../src/app/core/services/tool.service';
import { QueryResponse } from '../../../../src/app/core/models/tool.model';
import { OwnerChatComponent } from '../../../../src/app/features/owner/owner-chat/owner-chat.component';
import { FakeAuthService } from '../../support/fakes/fake-auth-service';
import { FakeIdentityScope } from '../../support/fakes/fake-identity-scope';
import { chatSession } from '../../support/builders/chat-session-builders';
import { kbEntry, paginatedKb } from '../../support/builders/kb-builders';
import { tool, toolCatalogResponse } from '../../support/builders/tool-builders';

describe('OwnerChatComponent visible session flow', () => {
  let fixture: ComponentFixture<OwnerChatComponent>;
  let component: OwnerChatComponent;
  let sessionService: FakeOwnerChatSessionService;
  let queryService: FakeOwnerChatQueryService;

  beforeEach(async () => {
    sessionService = new FakeOwnerChatSessionService([
      ownerChatSession({
        id: 'session_a',
        title: 'Contract review',
        messages: [
          message('a_user', 'user', 'Review this contract'),
          message('a_assistant', 'assistant', 'Session A answer', { toolsUsed: ['document_search'] }),
        ],
      }),
      ownerChatSession({
        id: 'session_b',
        title: 'Draft reply',
        messages: [
          message('b_user', 'user', 'Draft a reply'),
          message('b_assistant', 'assistant', 'Session B answer'),
        ],
      }),
    ]);
    queryService = new FakeOwnerChatQueryService();

    await TestBed.configureTestingModule({
      imports: [OwnerChatComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: fakeActivatedRoute() },
        { provide: AuthService, useClass: FakeAuthService },
        { provide: BusinessService, useClass: FakeOwnerChatBusinessService },
        { provide: IdentityScopeService, useClass: FakeIdentityScope },
        { provide: KnowledgeBaseService, useClass: FakeOwnerChatKnowledgeBaseService },
        { provide: QueryService, useValue: queryService },
        { provide: RecordScopeApiService, useValue: { listRecords: vi.fn(() => of({ records: [], total: 0 })) } },
        { provide: SessionService, useValue: sessionService },
        { provide: ToolService, useClass: FakeOwnerChatToolService },
      ],
    }).compileComponents();
  });

  it('switches visible sessions without bleeding composer document context', async () => {
    createComponent();
    await settle();

    expect(textContent()).toContain('Session A answer');
    expect(textContent()).not.toContain('Session B answer');

    component.onDocumentSelected({ document_id: 'doc_1', filename: 'Order Agreement.pdf' });
    fixture.detectChanges();
    expect(textContent()).toContain('Using document: Order Agreement.pdf');

    selectSidebarSession('Draft reply');
    await settle();
    expect(textContent()).toContain('Session B answer');
    expect(textContent()).not.toContain('Using document: Order Agreement.pdf');

    typeIntoComposer('Question for session B');
    selectSidebarSession('Contract review');
    await settle();
    expect(textContent()).toContain('Session A answer');
    expect(textContent()).toContain('Using document: Order Agreement.pdf');
    expect(composerValue()).toBe('');

    selectSidebarSession('Draft reply');
    await settle();
    expect(composerValue()).toBe('Question for session B');
  });

  it('keeps an in-flight answer attached to the origin session after the user switches chats', async () => {
    const queryResult = new Subject<QueryResponse>();
    queryService.executeQuery.mockReturnValue(queryResult.asObservable());
    createComponent();
    await settle();

    typeIntoComposer('Find payment obligations');
    clickSend();
    expect(textContent()).toContain('Thinking...');

    selectSidebarSession('Draft reply');
    await settle();
    expect(textContent()).toContain('Session B answer');
    expect(textContent()).not.toContain('Payment obligations answer');
    expect(composer().disabled).toBe(false);

    queryResult.next(successResponse('session_a', 'Payment obligations answer'));
    queryResult.complete();
    await settle();

    expect(textContent()).toContain('Session B answer');
    expect(textContent()).not.toContain('Payment obligations answer');

    selectSidebarSession('Contract review');
    await settle();
    expect(textContent()).toContain('Payment obligations answer');
  });

  it('asks for visible scope clarification before document-looking questions and sends workspace scope only after user chooses it', async () => {
    createComponent();
    await settle();

    typeIntoComposer('Summarize my uploaded agreement');
    clickSend();
    fixture.detectChanges();

    expect(queryService.executeQuery).not.toHaveBeenCalled();
    expect(textContent()).toContain('Should I answer generally, or use your workspace documents for a source-backed answer?');

    clickButtonByText('Search workspace documents');
    await settle();

    expect(queryService.executeQuery).toHaveBeenCalledTimes(1);
    const [, query, options] = queryService.executeQuery.mock.calls[0] as any[];
    expect(query).toBe('Summarize my uploaded agreement');
    expect(options).toMatchObject({
      selected_tools: ['document_search'],
      selected_context: {
        action: 'replace',
        mode: 'workspace',
        origin: 'workspace_toggle',
      },
    });
    expect(textContent()).toContain('Searching workspace documents');
  });

  it('evicts a terminally deleted active session without showing a ghost loading answer', async () => {
    queryService.executeQuery.mockReturnValue(throwError(() => ({ status: 410 })));
    queryService.normalizeError.mockReturnValue({
      code: 'SESSION_DELETED',
      sessionId: 'session_a',
      message: 'This chat was deleted in another tab.',
    } as any);
    createComponent();
    await settle();

    typeIntoComposer('Question for deleted chat');
    clickSend();
    await settle();

    expect(textContent()).toContain('This chat was deleted in another tab.');
    expect(textContent()).toContain('Session B answer');
    expect(textContent()).not.toContain('Question for deleted chat');
    expect(textContent()).not.toContain('Thinking...');
    expect(textContent()).not.toContain('Contract review');
  });

  it('retries the original failed query snapshot instead of the current composer context', async () => {
    sessionService.setSessions([
      ownerChatSession({
        id: 'session_retry',
        title: 'Retry chat',
        activeContext: { mode: 'documents', revision: 4, documents: { ids: ['doc_original'], labels: ['Original.pdf'] } },
        scopeRevision: 4,
        messages: [
          message('retry_user', 'user', 'Original failed question'),
          message('retry_error', 'assistant', 'The first attempt failed.', {
            isError: true,
            idempotencyKey: 'idem_retry',
            retrySnapshot: {
              query: 'Original failed question',
              selectedTools: ['document_search'],
              selectedToolSideEffects: ['read'],
              selectedContext: {
                action: 'replace',
                mode: 'documents',
                documents: { ids: ['doc_original'] },
                origin: 'ask_ai_picker',
                expected_scope_revision: 4,
              },
              responseMode: 'detailed',
              sessionId: 'session_retry',
              idempotencyKey: 'idem_retry',
              createdAt: '2026-05-30T10:00:00Z',
            },
          }),
        ],
      }),
    ]);
    const retryResult = new Subject<QueryResponse>();
    queryService.executeQuery.mockReturnValue(retryResult.asObservable());
    createComponent();
    await settle();

    component.onDocumentSelected({ document_id: 'doc_current', filename: 'Current picker.pdf' });
    fixture.detectChanges();
    clickRetry();

    expect(queryService.executeQuery).toHaveBeenCalledWith(
      'business_1',
      'Original failed question',
      expect.objectContaining({
        session_id: 'session_retry',
        idempotency_key: 'idem_retry',
        selected_tools: ['document_search'],
        selected_context: expect.objectContaining({
          documents: { ids: ['doc_original'] },
          expected_scope_revision: 4,
        }),
      }),
    );
    const retryOptions = (queryService.executeQuery.mock.calls[0] as any[])[2];
    expect(JSON.stringify(retryOptions)).not.toContain('doc_current');

    retryResult.next(successResponse('session_retry', 'Retry succeeded'));
    retryResult.complete();
    await settle();
    expect(textContent()).toContain('Retry succeeded');
    expect(textContent()).not.toContain('The first attempt failed.');
  });

  function createComponent(): void {
    fixture = TestBed.createComponent(OwnerChatComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    await Promise.resolve();
    fixture.detectChanges();
  }

  function typeIntoComposer(value: string): void {
    const input = composer();
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function composer(): HTMLTextAreaElement {
    const input = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement | null;
    expect(input).toBeTruthy();
    return input!;
  }

  function composerValue(): string {
    return composer().value;
  }

  function clickSend(): void {
    const send = fixture.nativeElement.querySelector('button[aria-label="Send message"]') as HTMLButtonElement | null;
    expect(send).toBeTruthy();
    send!.click();
    fixture.detectChanges();
  }

  function clickRetry(): void {
    const retry = fixture.nativeElement.querySelector('button[aria-label="Try this query again"]') as HTMLButtonElement | null;
    expect(retry).toBeTruthy();
    retry!.click();
    fixture.detectChanges();
  }

  function clickButtonByText(label: string): void {
    const button = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    const target = button.find(item => item.textContent?.includes(label));
    expect(target).toBeTruthy();
    target!.click();
    fixture.detectChanges();
  }

  function selectSidebarSession(title: string): void {
    const button = Array.from(fixture.nativeElement.querySelectorAll('aside button')) as HTMLButtonElement[];
    const target = button.find(item => item.textContent?.includes(title));
    expect(target).toBeTruthy();
    target!.click();
    fixture.detectChanges();
  }

  function textContent(): string {
    return (fixture.nativeElement.textContent || '').replace(/\s+/g, ' ').trim();
  }
});

class FakeOwnerChatSessionService {
  private readonly _sessions = signal<ChatSession[]>([]);
  private readonly _isLoading = signal(false);
  readonly sessions = this._sessions.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();

  constructor(sessions: ChatSession[]) {
    this.setSessions(sessions);
  }

  setSessions(sessions: ChatSession[]): void {
    this._sessions.set(sessions);
  }

  loadSessions = vi.fn(() => of(this._sessions()));
  ensureSessionHydrated = vi.fn((sessionId: string) => of(this._sessions().find(session => session.id === sessionId) || null));
  shouldRefreshSessionCache = vi.fn(() => false);
  getSessionSummary = vi.fn(() => of({ session_id: 'session_1', summary: null, turn_count: 0, has_summary: false }));
  createSession = vi.fn(() => {
    const session = ownerChatSession({ id: 'local_new', title: 'New Chat', messages: [] });
    this.updateLocalSession(session, true);
    return of(session);
  });
  renameSession = vi.fn((sessionId: string, title: string) => {
    const updated = this._sessions().find(session => session.id === sessionId);
    if (!updated) return of(null);
    const renamed = { ...updated, title };
    this.updateLocalSession(renamed);
    return of(renamed);
  });
  deleteSession = vi.fn((sessionId: string) => {
    this.evictLocalSession(sessionId);
    return of(true);
  });

  updateLocalSession(session: ChatSession, moveToTop = false): void {
    this._sessions.update(sessions => {
      const existing = sessions.filter(item => item.id !== session.id);
      return moveToTop ? [session, ...existing] : [...existing, session].sort(sortByOriginalOrder(sessions));
    });
  }

  replaceLocalSessionId(previousId: string, nextSession: ChatSession): void {
    this._sessions.update(sessions => {
      const index = sessions.findIndex(session => session.id === previousId);
      const withoutPrevious = sessions.filter(session => session.id !== previousId && session.id !== nextSession.id);
      if (index < 0) {
        return [nextSession, ...withoutPrevious];
      }
      withoutPrevious.splice(index, 0, nextSession);
      return withoutPrevious;
    });
  }

  evictLocalSession(sessionId: string): void {
    this._sessions.update(sessions => sessions.filter(session => session.id !== sessionId));
  }
}

class FakeOwnerChatQueryService {
  executeQuery = vi.fn(() => of(successResponse('session_a', 'Answer')));
  normalizeError = vi.fn(() => ({ message: 'Ask AI failed.' }));
  setSessionId = vi.fn();
  newSession = vi.fn();
  generateIdempotencyKey = vi.fn(() => 'idem_owner_chat');

  normalizeResponse(response: QueryResponse): any {
    return {
      response: response.data.response,
      toolsUsed: response.data.tools_used || [],
      selectedTools: response.data.tools_used || [],
      sources: response.data.sources || [],
      responseMode: response.data.response_mode || 'auto',
      tokenUsage: response.data.token_usage,
      cache: response.data.cache,
      contextStrategy: response.data.context_strategy,
      executionWarnings: response.data.execution_warnings || [],
      structuredData: response.data.structured_data ?? null,
      requestId: response.data.request_id,
      traceId: response.data.trace_id,
      sessionId: response.data.session_id,
      activeContext: response.data.active_context,
      scopeRevision: response.data.scope_revision,
    };
  }
}

class FakeOwnerChatBusinessService {
  private readonly _currentBusiness = signal(business());
  readonly currentBusiness = this._currentBusiness.asReadonly();

  getMyBusiness = vi.fn(() => of(business()));
  getDocuments = vi.fn(() => of({
    documents: [{ document_id: 'doc_1', filename: 'Order Agreement.pdf' }],
    total: 1,
    page: 1,
    page_size: 20,
  }));
}

class FakeOwnerChatToolService {
  private readonly _tools = signal([tool()]);
  private readonly _isLoading = signal(false);
  readonly tools = this._tools.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  getToolCatalog = vi.fn(() => of(toolCatalogResponse(this._tools())));
}

class FakeOwnerChatKnowledgeBaseService {
  listEntries = vi.fn(() => of(paginatedKb([kbEntry()])));
}

function fakeActivatedRoute(): Partial<ActivatedRoute> {
  const params = convertToParamMap({});
  return {
    snapshot: { queryParamMap: params } as ActivatedRoute['snapshot'],
    queryParamMap: of(params),
  };
}

function ownerChatSession(overrides: Partial<ChatSession> = {}): ChatSession {
  return chatSession({
    createdAt: new Date('2026-05-30T10:00:00Z'),
    updatedAt: new Date('2026-05-30T10:05:00Z'),
    surface: 'ask_ai',
    documentId: null,
    isHydrated: true,
    ...overrides,
  });
}

function message(
  id: string,
  role: 'user' | 'assistant',
  content: string,
  overrides: Partial<ChatSession['messages'][number]> = {},
): ChatSession['messages'][number] {
  return {
    id,
    role,
    content,
    timestamp: new Date('2026-05-30T10:00:00Z'),
    ...overrides,
  };
}

function successResponse(sessionId: string, response: string): QueryResponse {
  return {
    success: true,
    data: {
      response,
      response_mode: 'detailed',
      tools_used: ['document_search'],
      sources: [{ kind: 'document', source_id: 'doc_1', label: 'Order Agreement.pdf', tool: 'document_search' }],
      execution_warnings: [],
      session_id: sessionId,
      active_context: { mode: 'documents', revision: 5, documents: { ids: ['doc_1'], labels: ['Order Agreement.pdf'] } },
      scope_revision: 5,
      request_id: 'req_owner_chat',
      trace_id: 'trace_owner_chat',
    },
  };
}

function business(): any {
  return {
    business_id: 'business_1',
    business_name: 'Om Legal',
    domain: 'legal',
    subdomain: 'litigation',
    status: 'active',
    is_active: true,
  };
}

function sortByOriginalOrder(original: ChatSession[]): (a: ChatSession, b: ChatSession) => number {
  const order = new Map(original.map((session, index) => [session.id, index]));
  return (a, b) => (order.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.id) ?? Number.MAX_SAFE_INTEGER);
}
