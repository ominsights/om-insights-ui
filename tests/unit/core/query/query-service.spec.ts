import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';

import { environment } from '../../../../src/environments/environment';
import { IdentityScopeService } from '../../../../src/app/core/services/identity-scope.service';
import { QueryService } from '../../../../src/app/core/services/query.service';
import { FakeIdentityScope } from '../../support/fakes/fake-identity-scope';

describe('QueryService Ask AI request contract', () => {
  let service: QueryService;
  let http: HttpTestingController;
  let identityScope: FakeIdentityScope;

  beforeEach(() => {
    identityScope = new FakeIdentityScope();
    TestBed.configureTestingModule({
      providers: [
        QueryService,
        { provide: IdentityScopeService, useValue: identityScope },
      ],
    });

    service = TestBed.inject(QueryService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('sends client_session_id on first turn and never sends retired CE-shaped fields', () => {
    service.executeQuery('business_should_not_be_serialized', 'Summarize this', {
      responseMode: 'chart' as any,
      selected_tools: ['document_search'],
      selected_context: {
        action: 'replace',
        mode: 'documents',
        documents: { ids: ['doc_1'] },
        origin: 'ask_ai_picker',
      },
      debug: true,
    }).subscribe();

    const request = http.expectOne(`${environment.apiUrl}/query`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.client_session_id).toMatch(/^local_/);
    expect(request.request.body.session_id).toBeUndefined();
    expect(request.request.body.response_mode).toBe('tabular');
    expect(request.request.body.query).toBe('Summarize this');
    expect(request.request.body.selected_context.documents.ids).toEqual(['doc_1']);
    expect(request.request.body.selected_tools).toEqual(['document_search']);
    expect(request.request.body.business_id).toBeUndefined();
    expect(request.request.body.metadata).toBeUndefined();
    expect(request.request.body.filters).toBeUndefined();
    expect(request.request.body.record_scope).toBeUndefined();
    expect(request.request.body.document_filenames).toBeUndefined();
    expect(request.request.body.active_tools).toBeUndefined();

    request.flush(successResponse('session_1'));
  });

  it('sends canonical session_id on follow-up and omits client_session_id', () => {
    service.setSessionId('session_known');

    service.executeQuery('business_1', 'Follow up').subscribe();

    const request = http.expectOne(`${environment.apiUrl}/query`);
    expect(request.request.body.session_id).toBe('session_known');
    expect(request.request.body.client_session_id).toBeUndefined();
    request.flush(successResponse('session_known'));
  });

  it('does not auto-retry POST query failures', () => {
    let failed = false;
    service.executeQuery('business_1', 'Will fail').subscribe({
      error: () => { failed = true; },
    });

    const request = http.expectOne(`${environment.apiUrl}/query`);
    request.flush({ detail: 'failed' }, { status: 503, statusText: 'Service Unavailable' });

    expect(failed).toBe(true);
    http.expectNone(`${environment.apiUrl}/query`);
  });

  it('does not append stale responses after identity scope changes', () => {
    service.executeQuery('business_1', 'Slow question').subscribe();
    const request = http.expectOne(`${environment.apiUrl}/query`);

    identityScope.switchTo('user_2::business_2');
    request.flush(successResponse('session_stale'));

    expect(service.queryHistory()).toEqual([]);
  });

  it('normalizes assistant response metadata without flattening provenance', () => {
    const normalized = service.normalizeResponse(successResponse('session_1'), {
      query: 'What changed?',
      selectedTools: ['document_search'],
    });

    expect(normalized).toMatchObject({
      query: 'What changed?',
      response: 'Answer',
      responseMode: 'detailed',
      toolsUsed: ['document_search'],
      selectedTools: ['document_search'],
      requestId: 'req_1',
      traceId: 'trace_1',
      sessionId: 'session_1',
      scopeRevision: 3,
    });
    expect(normalized?.sources).toEqual([{ kind: 'document', source_id: 'doc_1', label: 'Order.pdf', tool: 'document_search' }]);
    expect(normalized?.tokenUsage?.total).toBe(30);
    expect(normalized?.cache?.hit).toBe(false);
    expect(normalized?.contextStrategy?.actual.scope_mode).toBe('document');
    expect(normalized?.executionWarnings).toEqual([{ code: 'partial' }]);
    expect(normalized?.structuredData).toEqual({ record_scope: { kind: 'matter' } });
    expect(normalized?.activeContext?.mode).toBe('documents');
  });
});

function successResponse(sessionId: string): any {
  return {
    success: true,
    data: {
      response: 'Answer',
      response_mode: 'detailed',
      tools_used: ['document_search'],
      sources: [{ kind: 'document', source_id: 'doc_1', label: 'Order.pdf', tool: 'document_search' }],
      token_usage: { pass1_input: 10, pass1_output: 5, pass2_input: 10, pass2_output: 5, total: 30 },
      cache: { hit: false },
      context_strategy: {
        schema_version: 'context_strategy.v1',
        query_type: 'legal',
        layout_hint: 'paragraph',
        needs_cross_session: false,
        is_document_scoped: true,
        candidate_kb_needed: false,
        planned: {},
        actual: { scope_mode: 'document' },
      },
      execution_warnings: [{ code: 'partial' }],
      structured_data: { record_scope: { kind: 'matter' } },
      request_id: 'req_1',
      trace_id: 'trace_1',
      session_id: sessionId,
      active_context: { mode: 'documents', revision: 3, documents: { ids: ['doc_1'] } },
      scope_revision: 3,
    },
  };
}
