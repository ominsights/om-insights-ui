import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';

import { environment } from '../../../../src/environments/environment';
import { AuthService } from '../../../../src/app/core/services/auth.service';
import { IdentityScopeService } from '../../../../src/app/core/services/identity-scope.service';
import { SessionService } from '../../../../src/app/core/services/session.service';
import { CHAT_SESSION_STORAGE_KEY_PREFIX } from '../../../../src/app/core/constants/storage.constants';
import { FakeAuthService } from '../../support/fakes/fake-auth-service';
import { FakeIdentityScope } from '../../support/fakes/fake-identity-scope';
import { backendSession, chatSession } from '../../support/builders/chat-session-builders';

describe('SessionService backend-authoritative Ask AI sessions', () => {
  let service: SessionService;
  let http: HttpTestingController;
  let auth: FakeAuthService;
  let identityScope: FakeIdentityScope;

  beforeEach(() => {
    auth = new FakeAuthService();
    identityScope = new FakeIdentityScope();
    TestBed.configureTestingModule({
      providers: [
        SessionService,
        { provide: AuthService, useValue: auth },
        { provide: IdentityScopeService, useValue: identityScope },
      ],
    });
    service = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('loads only main Ask AI sessions and does not revive stale normal local sessions on backend-empty success', () => {
    localStorage.setItem(storageKey(), JSON.stringify([
      serialize(chatSession({ id: 'session_stale', title: 'Stale local' })),
    ]));

    let result: any[] = [];
    service.loadSessions({ forceRefresh: true }).subscribe(sessions => { result = sessions; });

    const request = http.expectOne(req => req.url === `${environment.apiUrl}/sessions`);
    request.flush({
      success: true,
      total: 2,
      sessions: [
        backendSession({ id: 'session_main', title: 'Main', surface: 'ask_ai' }),
        backendSession({ id: 'session_doc', title: 'Doc', surface: 'document_chat', document_id: 'doc_1' }),
      ],
    });

    expect(result.map(session => session.id)).toEqual(['session_main']);
    expect(service.sessions().map(session => session.id)).toEqual(['session_main']);
  });

  it('uses local fallback for backend-unavailable session lists but not for auth or permission failures', () => {
    localStorage.setItem(storageKey(), JSON.stringify([
      serialize(chatSession({ id: 'session_cached', title: 'Cached' })),
    ]));

    let networkResult: any[] = [];
    service.loadSessions({ forceRefresh: true }).subscribe(sessions => { networkResult = sessions; });
    http.expectOne(req => req.url === `${environment.apiUrl}/sessions`)
      .flush(null, { status: 0, statusText: 'Network Error' });
    expect(networkResult.map(session => session.id)).toEqual(['session_cached']);

    let forbiddenResult: any[] = [chatSession({ id: 'placeholder' })];
    service.loadSessions({ forceRefresh: true }).subscribe(sessions => { forbiddenResult = sessions; });
    http.expectOne(req => req.url === `${environment.apiUrl}/sessions`)
      .flush({ detail: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });
    expect(forbiddenResult).toEqual([]);
    expect(service.sessions()).toEqual([]);
  });

  it('evicts local session on terminal missing and avoids local fallback on 401/403', () => {
    service.updateLocalSession(chatSession({ id: 'session_deleted' }), false, { broadcast: false });

    let deletedResult: any = undefined;
    service.getSession('session_deleted').subscribe(session => { deletedResult = session; });
    http.expectOne(`${environment.apiUrl}/sessions/session_deleted`)
      .flush({ detail: { code: 'SESSION_DELETED' } }, { status: 410, statusText: 'Gone' });
    expect(deletedResult).toBeNull();
    expect(service.sessions()).toEqual([]);

    localStorage.setItem(storageKey(), JSON.stringify([
      serialize(chatSession({ id: 'session_forbidden', title: 'Forbidden local' })),
    ]));
    let forbiddenResult: any = 'not-called';
    service.getSession('session_forbidden').subscribe(session => { forbiddenResult = session; });
    http.expectOne(`${environment.apiUrl}/sessions/session_forbidden`)
      .flush({ detail: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    expect(forbiddenResult).toBeNull();
  });

  it('falls back to matching local document chat only when document session lookup fails', () => {
    localStorage.setItem(storageKey(), JSON.stringify([
      serialize(chatSession({ id: 'doc_session', surface: 'document_chat', documentId: 'doc_1' })),
    ]));

    let emptyResult: any = 'not-called';
    service.getDocumentSession('doc_1').subscribe(session => { emptyResult = session; });
    http.expectOne(req => req.url === `${environment.apiUrl}/sessions` && req.params.get('document_id') === 'doc_1')
      .flush({ success: true, total: 0, sessions: [] });
    expect(emptyResult).toBeNull();
    expect(storedSessionIds()).toEqual([]);

    localStorage.setItem(storageKey(), JSON.stringify([
      serialize(chatSession({ id: 'doc_session', surface: 'document_chat', documentId: 'doc_1' })),
    ]));
    let fallbackResult: any = null;
    service.getDocumentSession('doc_1').subscribe(session => { fallbackResult = session; });
    http.expectOne(req => req.url === `${environment.apiUrl}/sessions` && req.params.get('document_id') === 'doc_1')
      .flush(null, { status: 0, statusText: 'Network Error' });
    expect(fallbackResult?.id).toBe('doc_session');
  });

  it('creates true temporary sessions on backend create failure', () => {
    let created: any = null;
    service.createSession('Draft chat').subscribe(session => { created = session; });

    http.expectOne(`${environment.apiUrl}/sessions`)
      .flush({ detail: 'Down' }, { status: 503, statusText: 'Unavailable' });

    expect(created.id).toMatch(/^local_/);
    expect(created.clientSessionId).toBe(created.id);
    expect(created.isTemporary).toBe(true);
    expect(created.id.startsWith('session_')).toBe(false);
  });

  it('preserves local transient first-turn messages when replacing temp id with canonical session', () => {
    service.updateLocalSession(chatSession({
      id: 'local_temp',
      clientSessionId: 'local_temp',
      isTemporary: true,
      messages: [
        { id: 'user_1', role: 'user', content: 'Question', timestamp: new Date('2026-05-30T10:00:00Z'), idempotencyKey: 'idem_1' },
        { id: 'loading_1', role: 'assistant', content: '', timestamp: new Date('2026-05-30T10:00:01Z'), isLoading: true, idempotencyKey: 'idem_1' },
      ],
    }), false, { broadcast: false });

    service.replaceLocalSessionId('local_temp', chatSession({ id: 'session_canonical', messages: [] }));

    expect(service.sessions()).toHaveLength(1);
    expect(service.sessions()[0].id).toBe('session_canonical');
    expect(service.sessions()[0].messages.map(message => message.id)).toEqual(['user_1', 'loading_1']);
  });

  it('rolls back rename/delete on transient backend failure and treats missing delete as success', () => {
    service.updateLocalSession(chatSession({ id: 'session_1', title: 'Original' }), false, { broadcast: false });

    service.renameSession('session_1', 'Renamed').subscribe();
    expect(service.sessions()[0].title).toBe('Renamed');
    http.expectOne(`${environment.apiUrl}/sessions/session_1/title`)
      .flush({ detail: 'Down' }, { status: 503, statusText: 'Unavailable' });
    expect(service.sessions()[0].title).toBe('Original');

    service.deleteSession('session_1').subscribe();
    expect(service.sessions()).toEqual([]);
    http.expectOne(`${environment.apiUrl}/sessions/session_1`)
      .flush({ detail: 'Down' }, { status: 503, statusText: 'Unavailable' });
    expect(service.sessions()[0].id).toBe('session_1');

    service.deleteSession('session_1').subscribe();
    http.expectOne(`${environment.apiUrl}/sessions/session_1`)
      .flush({ detail: { code: 'SESSION_NOT_FOUND' } }, { status: 404, statusText: 'Not Found' });
    expect(service.sessions()).toEqual([]);
  });
});

function storageKey(): string {
  return `${CHAT_SESSION_STORAGE_KEY_PREFIX}:user_1:business_1`;
}

function serialize(session: ReturnType<typeof chatSession>): Record<string, unknown> {
  return {
    ...session,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
    messages: session.messages.map(message => ({
      ...message,
      timestamp: message.timestamp.toISOString(),
    })),
  };
}

function storedSessionIds(): string[] {
  return (JSON.parse(localStorage.getItem(storageKey()) || '[]') as Array<{ id: string }>)
    .map(session => session.id);
}
