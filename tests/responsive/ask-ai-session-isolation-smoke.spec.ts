import { chromium, devices, expect, test, webkit, type Page, type Request, type Response, type Route } from '@playwright/test';
import { AUTH_CONTEXTS } from './auth-contexts';
import { installMockApi } from './mock-api';
import { parseResponsiveArgs } from './args';
import { RESPONSIVE_ROUTES } from './routes';

const args = parseResponsiveArgs();
const ownerChatRoute = RESPONSIVE_ROUTES.find(route => route.slug === 'owner_chat');
const OWNER_STORAGE_STATE = AUTH_CONTEXTS['owner-with-business'].storageStatePath;
const CHAT_STORAGE_KEY = 'om_chat_sessions:user_owner_001:biz_demo_001';

type OperationType =
  | 'create'
  | 'create_for_query'
  | 'query_append'
  | 'query_append_skipped'
  | 'rename'
  | 'delete';

interface SmokeMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  dedupe_key?: string;
}

interface SmokeSession {
  session_id: string;
  title: string;
  messages: SmokeMessage[];
  message_count: number;
  last_message_preview: string | null;
  active_context: Record<string, any>;
  scope_revision: number;
  surface: 'ask_ai' | 'document_chat';
  document_id: string | null;
  client_session_ids: string[];
  created_at: string;
  updated_at: string;
}

interface SmokeOperation {
  type: OperationType;
  sessionId: string;
  beforeMessageCount?: number;
  afterMessageCount?: number;
  path?: string;
}

interface SmokeHttpRequest {
  method: string;
  path: string;
  body: Record<string, any> | null;
}

interface QuerySubmission {
  response: Promise<Response>;
  finished: () => Promise<Response>;
}

class SmokeSessionStore {
  readonly sessions = new Map<string, SmokeSession>();
  readonly operations: SmokeOperation[] = [];
  readonly httpRequests: SmokeHttpRequest[] = [];
  readonly queryPayloads: Record<string, any>[] = [];
  readonly queryDelays = new Map<string, number>();

  private readonly clientSessionIds = new Map<string, string>();
  private readonly inFlightSessionIds = new Set<string>();
  private sequence = 1;
  private clock = Date.UTC(2026, 4, 30, 12, 0, 0);
  private readonly faultCounts = new Map<string, number>();

  seedSession(id: string, title: string, messages: SmokeMessage[] = []): SmokeSession {
    const now = this.nextTimestamp();
    const session: SmokeSession = {
      session_id: id,
      title,
      messages: [...messages],
      message_count: messages.length,
      last_message_preview: previewFromMessages(messages),
      active_context: defaultActiveContext(0),
      scope_revision: 0,
      surface: 'ask_ai',
      document_id: null,
      client_session_ids: [],
      created_at: now,
      updated_at: now,
    };
    this.sessions.set(id, session);
    return session;
  }

  queryTextsFor(sessionId: string): string[] {
    return (this.sessions.get(sessionId)?.messages || [])
      .filter(message => message.role === 'user')
      .map(message => message.content);
  }

  async handleRoute(route: Route): Promise<void> {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/v1/, '') || '/';
    const method = request.method();

    if (!this.handles(method, path)) {
      await route.fallback();
      return;
    }

    const body = this.requestBody(request);
    this.httpRequests.push({ method, path, body });

    if (method === 'GET' && path === '/sessions') {
      const documentId = url.searchParams.get('document_id');
      const sessions = this.listSessions(documentId);
      await json(route, 200, { success: true, sessions, total: sessions.length });
      return;
    }

    if (method === 'POST' && path === '/sessions') {
      const session = this.createSession(String(body?.['title'] || 'New Chat'));
      await json(route, 200, { success: true, session: this.fullSession(session) });
      return;
    }

    const titleMatch = path.match(/^\/sessions\/([^/]+)\/title$/);
    if (method === 'PATCH' && titleMatch) {
      const session = this.sessions.get(decodeURIComponent(titleMatch[1]));
      if (!session) {
        await json(route, 404, { success: false, message: 'Session not found' });
        return;
      }
      const beforeMessageCount = session.messages.length;
      session.title = String(body?.['title'] || 'New Chat').trim() || 'New Chat';
      session.updated_at = this.nextTimestamp();
      this.operations.push({
        type: 'rename',
        sessionId: session.session_id,
        beforeMessageCount,
        afterMessageCount: session.messages.length,
        path,
      });
      await json(route, 200, { success: true, session: this.fullSession(session) });
      return;
    }

    const sessionMatch = path.match(/^\/sessions\/([^/]+)$/);
    if (sessionMatch) {
      const sessionId = decodeURIComponent(sessionMatch[1]);
      if (method === 'GET') {
        const session = this.sessions.get(sessionId);
        await json(
          route,
          session ? 200 : 404,
          session ? { success: true, session: this.fullSession(session) } : { success: false, message: 'Session not found' },
        );
        return;
      }
      if (method === 'DELETE') {
        const beforeMessageCount = this.sessions.get(sessionId)?.messages.length ?? 0;
        this.sessions.delete(sessionId);
        this.operations.push({
          type: 'delete',
          sessionId,
          beforeMessageCount,
          afterMessageCount: 0,
          path,
        });
        await json(route, 200, { success: true });
        return;
      }
    }

    if (method === 'POST' && path === '/query') {
      await this.handleQuery(route, body || {});
      return;
    }

    await route.fallback();
  }

  private handles(method: string, path: string): boolean {
    if (method === 'POST' && path === '/query') return true;
    if (method === 'GET' && path === '/sessions') return true;
    if (method === 'POST' && path === '/sessions') return true;
    if (/^\/sessions\/[^/]+$/.test(path) && ['GET', 'DELETE'].includes(method)) return true;
    if (/^\/sessions\/[^/]+\/title$/.test(path) && method === 'PATCH') return true;
    return false;
  }

  private async handleQuery(route: Route, payload: Record<string, any>): Promise<void> {
    this.queryPayloads.push(payload);
    if (!String(payload['session_id'] || '').trim() && !String(payload['client_session_id'] || '').trim()) {
      await this.queryError(route, 400, 'CLIENT_SESSION_ID_REQUIRED', 'Start the chat again. The browser did not send a client session id.', {});
      return;
    }
    const session = this.ensureQuerySession(payload);
    if (!session) {
      const sessionId = String(payload['session_id'] || '').trim();
      await this.queryError(route, 404, 'SESSION_NOT_FOUND', 'This chat no longer exists. Start a new chat to continue.', {
        session_id: sessionId,
        active_context: defaultActiveContext(0),
        scope_revision: 0,
      });
      return;
    }

    if (this.inFlightSessionIds.has(session.session_id)) {
      await this.queryError(route, 409, 'SESSION_QUERY_IN_FLIGHT', 'This chat is already answering another question. Please wait, then try again.', {
        session_id: session.session_id,
        active_context: session.active_context,
        scope_revision: session.scope_revision,
      });
      return;
    }

    this.inFlightSessionIds.add(session.session_id);
    const activeContext = this.applySelectedContext(session, payload['selected_context']);
    const query = String(payload['query'] || '');
    const fault = this.consumeFault(query);

    try {
      const delayMs = this.delayFor(query);
      if (delayMs > 0) {
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }

      if (fault) {
        await this.queryError(route, fault.status, fault.code, fault.message, {
          session_id: session.session_id,
          active_context: activeContext,
          scope_revision: activeContext['revision'] || 0,
        });
        return;
      }

      const latestSession = this.sessions.get(session.session_id);
      if (!latestSession) {
        this.operations.push({
          type: 'query_append_skipped',
          sessionId: session.session_id,
          beforeMessageCount: session.messages.length,
          afterMessageCount: 0,
          path: '/query',
        });
        await this.queryError(route, 410, 'SESSION_DELETED', 'This chat was deleted before the answer finished. The answer was discarded.', {
          session_id: session.session_id,
          active_context: activeContext,
          scope_revision: activeContext['revision'] || 0,
        });
        return;
      }

      this.appendQueryTurn(latestSession, payload);

      await json(route, 200, {
        success: true,
        data: {
          schema_version: 'query_response.v1',
          request_id: payload['request_id'] || `req_${this.sequence++}`,
          trace_id: `trace_${this.sequence++}`,
          session_id: session.session_id,
          active_context: activeContext,
          scope_revision: activeContext['revision'] || 0,
          response: `Smoke answer for: ${query}`,
          response_mode: payload['response_mode'] || 'auto',
          tools_used: [],
          sources: [],
          token_usage: { total: 12 },
          cache: { hit: false, tier: null },
          execution_warnings: [],
          structured_data: null,
          context_strategy: { schema_version: 'context_strategy.v1', actual: { tool_calls_count: 0 } },
        },
      });
    } finally {
      this.inFlightSessionIds.delete(session.session_id);
    }
  }

  private createSession(title: string): SmokeSession {
    const session = this.seedSession(`session_smoke_${this.sequence++}`, title);
    this.operations.push({
      type: 'create',
      sessionId: session.session_id,
      beforeMessageCount: 0,
      afterMessageCount: 0,
      path: '/sessions',
    });
    return session;
  }

  private ensureQuerySession(payload: Record<string, any>): SmokeSession | null {
    const sessionId = String(payload['session_id'] || '').trim();
    if (sessionId && this.sessions.has(sessionId)) {
      return this.sessions.get(sessionId)!;
    }
    if (sessionId) {
      return null;
    }

    const clientSessionId = String(payload['client_session_id'] || '').trim();
    const mappedSessionId = clientSessionId ? this.clientSessionIds.get(clientSessionId) : undefined;
    if (mappedSessionId && this.sessions.has(mappedSessionId)) {
      return this.sessions.get(mappedSessionId)!;
    }

    const session = this.seedSession(`session_query_${this.sequence++}`, titleFromQuery(String(payload['query'] || 'New Chat')));
    if (clientSessionId) {
      session.client_session_ids.push(clientSessionId);
      this.clientSessionIds.set(clientSessionId, session.session_id);
    }
    this.operations.push({
      type: 'create_for_query',
      sessionId: session.session_id,
      beforeMessageCount: 0,
      afterMessageCount: 0,
      path: '/query',
    });
    return session;
  }

  private async queryError(
    route: Route,
    status: number,
    code: string,
    message: string,
    details: Record<string, any>,
  ): Promise<void> {
    await json(route, status, {
      success: false,
      message,
      detail: {
        code,
        message,
        ...details,
      },
      error: {
        code,
        message,
        details,
      },
    });
  }

  private appendQueryTurn(session: SmokeSession, payload: Record<string, any>): void {
    const beforeMessageCount = session.messages.length;
    const query = String(payload['query'] || '');
    const dedupeKey = String(payload['idempotency_key'] || payload['request_id'] || `dedupe_${this.sequence++}`);
    if (session.messages.some(message => message.dedupe_key === dedupeKey)) {
      this.operations.push({
        type: 'query_append',
        sessionId: session.session_id,
        beforeMessageCount,
        afterMessageCount: beforeMessageCount,
        path: '/query',
      });
      return;
    }
    const now = this.nextTimestamp();
    const assistant = `Smoke answer for: ${query}`;
    session.messages.push(
      {
        id: `${dedupeKey}_user`,
        role: 'user',
        content: query,
        timestamp: now,
        dedupe_key: dedupeKey,
      },
      {
        id: `${dedupeKey}_assistant`,
        role: 'assistant',
        content: assistant,
        timestamp: now,
        dedupe_key: dedupeKey,
      },
    );
    if (beforeMessageCount === 0 && (!session.title || session.title === 'New Chat')) {
      session.title = titleFromQuery(query);
    }
    session.message_count = session.messages.length;
    session.last_message_preview = assistant;
    session.updated_at = now;
    this.operations.push({
      type: 'query_append',
      sessionId: session.session_id,
      beforeMessageCount,
      afterMessageCount: session.messages.length,
      path: '/query',
    });
  }

  private applySelectedContext(session: SmokeSession, selectedContext: Record<string, any> | undefined): Record<string, any> {
    if (!selectedContext) {
      return session.active_context;
    }
    const revision = Number(session.active_context?.['revision'] || 0) + 1;
    const mode = selectedContext['action'] === 'clear' ? 'general' : selectedContext['mode'] || 'general';
    const activeContext = {
      mode,
      documents: selectedContext['action'] === 'clear' ? { ids: [], labels: [] } : selectedContext['documents'] || { ids: [], labels: [] },
      record: selectedContext['action'] === 'clear' ? null : selectedContext['record'] || null,
      knowledge: selectedContext['action'] === 'clear' ? { entry_ids: [], labels: [] } : selectedContext['knowledge'] || { entry_ids: [], labels: [] },
      origin: selectedContext['origin'] || null,
      revision,
    };
    session.active_context = activeContext;
    session.scope_revision = revision;
    session.updated_at = this.nextTimestamp();
    return activeContext;
  }

  private listSessions(documentId: string | null): Record<string, any>[] {
    return Array.from(this.sessions.values())
      .filter(session => documentId ? session.document_id === documentId : session.surface !== 'document_chat' && !session.document_id)
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
      .map(session => ({
        session_id: session.session_id,
        id: session.session_id,
        title: session.title,
        created_at: session.created_at,
        updated_at: session.updated_at,
        document_id: session.document_id,
        active_context: session.active_context,
        scope_revision: session.scope_revision,
        surface: session.surface,
        message_count: session.message_count,
        last_message_preview: session.last_message_preview,
      }));
  }

  private fullSession(session: SmokeSession): Record<string, any> {
    return {
      ...this.listSessions(session.document_id).find(item => item['session_id'] === session.session_id),
      messages: session.messages,
    };
  }

  private delayFor(query: string): number {
    for (const [needle, delayMs] of this.queryDelays.entries()) {
      if (query.includes(needle)) {
        return delayMs;
      }
    }
    return 0;
  }

  private consumeFault(query: string): { status: number; code: string; message: string } | null {
    if (query.includes('CE_FAIL_ONCE')) {
      const count = this.faultCounts.get('CE_FAIL_ONCE') || 0;
      this.faultCounts.set('CE_FAIL_ONCE', count + 1);
      if (count === 0) {
        return { status: 502, code: 'CE_UNAVAILABLE', message: 'AI service temporarily unavailable' };
      }
    }
    if (query.includes('CE_TIMEOUT_ONCE')) {
      const count = this.faultCounts.get('CE_TIMEOUT_ONCE') || 0;
      this.faultCounts.set('CE_TIMEOUT_ONCE', count + 1);
      if (count === 0) {
        return { status: 504, code: 'CE_TIMEOUT', message: 'AI processing timed out. Please try again.' };
      }
    }
    return null;
  }

  private requestBody(request: ReturnType<Route['request']>): Record<string, any> | null {
    try {
      return request.postDataJSON();
    } catch {
      return null;
    }
  }

  private nextTimestamp(): string {
    this.clock += 1000;
    return new Date(this.clock).toISOString();
  }
}

test.describe('Ask AI session isolation smoke', () => {
  test.skip(args.mode !== 'mock', 'session isolation smoke uses the shared in-memory BS/Mongo route layer');

  test.use({
    storageState: OWNER_STORAGE_STATE,
    viewport: { width: 1366, height: 900 },
  });

  test('same user in Chromium desktop and WebKit mobile creates isolated sessions', async () => {
    const store = new SmokeSessionStore();
    const chromiumBrowser = await chromium.launch();
    const webkitBrowser = await webkit.launch();

    try {
      const chromeContext = await chromiumBrowser.newContext({
        ...devices['Desktop Chrome'],
        storageState: OWNER_STORAGE_STATE,
      });
      const safariContext = await webkitBrowser.newContext({
        ...devices['iPhone 12'],
        storageState: OWNER_STORAGE_STATE,
      });
      const chromePage = await chromeContext.newPage();
      const safariPage = await safariContext.newPage();
      await prepareChatPage(chromePage, store);
      await prepareChatPage(safariPage, store);

      await (await sendQuery(chromePage, 'Chrome desktop isolated query')).finished();
      await (await sendQuery(safariPage, 'Mobile Safari isolated query')).finished();

      const sessions = Array.from(store.sessions.values());
      expect(sessions).toHaveLength(2);
      expect(new Set(sessions.map(session => session.session_id)).size).toBe(2);
      expect(sessions.some(session => session.messages.some(message => message.content === 'Chrome desktop isolated query'))).toBe(true);
      expect(sessions.some(session => session.messages.some(message => message.content === 'Mobile Safari isolated query'))).toBe(true);
      expect(store.queryTextsFor(sessions[0].session_id)).not.toEqual(store.queryTextsFor(sessions[1].session_id));
      expectForbiddenSessionWrites(store);

      await expect(chatMain(chromePage)).toContainText('Chrome desktop isolated query');
      await expect(chatMain(chromePage)).not.toContainText('Mobile Safari isolated query');
      await expect(chatMain(safariPage)).toContainText('Mobile Safari isolated query');
      await expect(chatMain(safariPage)).not.toContainText('Chrome desktop isolated query');

      await chromeContext.close();
      await safariContext.close();
    } finally {
      await chromiumBrowser.close();
      await webkitBrowser.close();
    }
  });

  test('same user in two tabs keeps in-flight answers attached to the originating session', async ({ browser }) => {
    const store = new SmokeSessionStore();
    store.seedSession('session_alpha', 'Alpha Session');
    store.seedSession('session_beta', 'Beta Session');
    store.queryDelays.set('slow alpha switching', 500);

    const context = await browser.newContext({
      storageState: OWNER_STORAGE_STATE,
      viewport: { width: 1366, height: 900 },
    });
    const tabOne = await context.newPage();
    const tabTwo = await context.newPage();
    await prepareChatPage(tabOne, store);
    await prepareChatPage(tabTwo, store);

    await selectSession(tabOne, 'Alpha Session');
    const slowAlphaResponse = await sendQuery(tabOne, 'slow alpha switching');
    await selectSession(tabOne, 'Beta Session');
    await (await sendQuery(tabOne, 'fast beta switching')).finished();
    await slowAlphaResponse.finished();

    expect(store.queryTextsFor('session_alpha')).toEqual(['slow alpha switching']);
    expect(store.queryTextsFor('session_beta')).toEqual(['fast beta switching']);
    expectForbiddenSessionWrites(store);

    await selectSession(tabOne, 'slow alpha switching');
    await expect(chatMain(tabOne)).toContainText('slow alpha switching');
    await expect(chatMain(tabOne)).not.toContainText('fast beta switching');
    await selectSession(tabOne, 'fast beta switching');
    await expect(chatMain(tabOne)).toContainText('fast beta switching');
    await expect(chatMain(tabOne)).not.toContainText('slow alpha switching');

    await context.close();
  });

  test('same session in two tabs rejects concurrent submit and allows retry after first answer', async ({ browser }) => {
    const store = new SmokeSessionStore();
    store.seedSession('session_busy', 'Busy Session');
    store.queryDelays.set('slow busy primary', 800);

    const context = await browser.newContext({
      storageState: OWNER_STORAGE_STATE,
      viewport: { width: 1366, height: 900 },
    });
    const tabOne = await context.newPage();
    const tabTwo = await context.newPage();
    await prepareChatPage(tabOne, store);
    await prepareChatPage(tabTwo, store);

    await selectSession(tabOne, 'Busy Session');
    await selectSession(tabTwo, 'Busy Session');

    const firstResponse = await sendQuery(tabOne, 'slow busy primary');
    const busyResponse = await sendQuery(tabTwo, 'second concurrent busy query');
    expect((await busyResponse.finished()).status()).toBe(409);
    await expect(chatMain(tabTwo)).toContainText('already answering another question');

    await firstResponse.finished();
    const retryResponsePromise = pageQueryResponse(tabTwo, 'second concurrent busy query');
    await tabTwo.getByRole('button', { name: /try this query again/i }).click();
    expect((await retryResponsePromise).status()).toBe(200);

    expect(store.queryTextsFor('session_busy')).toEqual(['slow busy primary', 'second concurrent busy query']);
    expectForbiddenSessionWrites(store);

    await context.close();
  });

  test('rename and delete from another tab do not corrupt in-flight session state', async ({ browser }) => {
    const store = new SmokeSessionStore();
    store.seedSession('session_rename', 'Rename Race');
    store.seedSession('session_delete', 'Delete Race');
    store.queryDelays.set('slow rename race', 450);
    store.queryDelays.set('slow delete race', 2000);

    const context = await browser.newContext({
      storageState: OWNER_STORAGE_STATE,
      viewport: { width: 1366, height: 900 },
    });
    const tabOne = await context.newPage();
    const tabTwo = await context.newPage();
    await prepareChatPage(tabOne, store);
    await prepareChatPage(tabTwo, store);

    await selectSession(tabOne, 'Rename Race');
    const renameResponse = await sendQuery(tabOne, 'slow rename race');
    await renameSession(tabTwo, /Rename Race|slow rename race/, 'Renamed During Query');
    await renameResponse.finished();

    expect(store.sessions.get('session_rename')?.title).toBe('Renamed During Query');
    expect(store.queryTextsFor('session_rename')).toEqual(['slow rename race']);

    await selectSession(tabOne, 'Delete Race');
    const deleteResponse = await sendQuery(tabOne, 'slow delete race');
    await deleteSession(tabTwo, /Delete Race|slow delete race/);
    await deleteResponse.finished();

    expect(store.sessions.has('session_delete')).toBe(false);
    expect(store.queryPayloads.some(payload => payload['query'] === 'slow delete race')).toBe(true);
    await expect.poll(() => localSessionIds(tabOne).then(ids => ids.includes('session_delete'))).toBe(false);
    await tabOne.reload({ waitUntil: 'domcontentloaded' });
    await expect(tabOne.locator('aside')).not.toContainText('Delete Race');
    expectForbiddenSessionWrites(store);

    await context.close();
  });

  test('remote delete without browser broadcast returns terminal session deleted and evicts stale UI', async ({ browser }) => {
    const store = new SmokeSessionStore();
    store.seedSession('session_remote_delete', 'Remote Delete Race');
    store.queryDelays.set('slow remote delete race', 700);

    const firstContext = await browser.newContext({
      storageState: OWNER_STORAGE_STATE,
      viewport: { width: 1366, height: 900 },
    });
    const secondContext = await browser.newContext({
      storageState: OWNER_STORAGE_STATE,
      viewport: { width: 1366, height: 900 },
    });
    const queryingPage = await firstContext.newPage();
    const deletingPage = await secondContext.newPage();
    await prepareChatPage(queryingPage, store);
    await prepareChatPage(deletingPage, store);

    await selectSession(queryingPage, 'Remote Delete Race');
    const inFlightResponse = await sendQuery(queryingPage, 'slow remote delete race');
    await deleteSession(deletingPage, 'Remote Delete Race');

    expect((await inFlightResponse.finished()).status()).toBe(410);
    expect(store.sessions.has('session_remote_delete')).toBe(false);
    expect(store.operations.some(operation =>
      operation.type === 'query_append_skipped'
      && operation.sessionId === 'session_remote_delete'
    )).toBe(true);
    await expect(chatMain(queryingPage)).toContainText('deleted before the answer finished');
    await expect.poll(() => localSessionIds(queryingPage).then(ids => ids.includes('session_remote_delete'))).toBe(false);
    await queryingPage.reload({ waitUntil: 'domcontentloaded' });
    await expect(queryingPage.locator('aside')).not.toContainText('Remote Delete Race');
    expectForbiddenSessionWrites(store);

    await firstContext.close();
    await secondContext.close();
  });

  test('remote delete before submit returns session not found and removes the stale local chat', async ({ browser }) => {
    const store = new SmokeSessionStore();
    store.seedSession('session_stale_before_submit', 'Remote Stale Session');

    const firstContext = await browser.newContext({
      storageState: OWNER_STORAGE_STATE,
      viewport: { width: 1366, height: 900 },
    });
    const secondContext = await browser.newContext({
      storageState: OWNER_STORAGE_STATE,
      viewport: { width: 1366, height: 900 },
    });
    const stalePage = await firstContext.newPage();
    const deletingPage = await secondContext.newPage();
    await prepareChatPage(stalePage, store);
    await prepareChatPage(deletingPage, store);

    await selectSession(stalePage, 'Remote Stale Session');
    await deleteSession(deletingPage, 'Remote Stale Session');
    const staleResponse = await sendQuery(stalePage, 'ask after remote delete');

    expect((await staleResponse.finished()).status()).toBe(404);
    await expect(chatMain(stalePage)).toContainText('chat no longer exists');
    await expect.poll(() => localSessionIds(stalePage).then(ids => ids.includes('session_stale_before_submit'))).toBe(false);
    await stalePage.reload({ waitUntil: 'domcontentloaded' });
    await expect(stalePage.locator('aside')).not.toContainText('Remote Stale Session');
    expectForbiddenSessionWrites(store);

    await firstContext.close();
    await secondContext.close();
  });

  test('first-turn CE failure reconciles the local temp session to the canonical session', async ({ page }) => {
    const store = new SmokeSessionStore();
    await prepareChatPage(page, store);

    await (await sendQuery(page, 'CE_FAIL_ONCE first turn failure')).finished().catch(() => undefined);
    const canonicalSessionId = Array.from(store.sessions.keys())[0];

    expect(canonicalSessionId).toMatch(/^session_query_/);
    expect(store.queryPayloads[0]['session_id']).toBeUndefined();
    expect(store.queryPayloads[0]['client_session_id']).toMatch(/^local_/);
    await expect(page.getByRole('button', { name: /try this query again/i })).toBeVisible();
    await expect.poll(() => localSessionIds(page).then(ids => ids.some(id => id.startsWith('local_')))).toBe(false);
    await expect.poll(() => localSessionIds(page).then(ids => ids.includes(canonicalSessionId))).toBe(true);

    const retryResponsePromise = page.waitForResponse(response =>
      new URL(response.url()).pathname.endsWith('/v1/query') && response.request().method() === 'POST'
    );
    await page.getByRole('button', { name: /try this query again/i }).click();
    await retryResponsePromise;

    expect(store.queryPayloads[1]['session_id']).toBe(canonicalSessionId);
    expect(store.queryPayloads[1]['client_session_id']).toBeUndefined();
    expect(store.queryTextsFor(canonicalSessionId)).toEqual(['CE_FAIL_ONCE first turn failure']);
    expectForbiddenSessionWrites(store);
  });

  test('first-turn CE timeout keeps canonical recovery data and no local temp persistence', async ({ page }) => {
    const store = new SmokeSessionStore();
    await prepareChatPage(page, store);

    await (await sendQuery(page, 'CE_TIMEOUT_ONCE first turn timeout')).finished().catch(() => undefined);
    const canonicalSessionId = Array.from(store.sessions.keys())[0];

    expect(canonicalSessionId).toMatch(/^session_query_/);
    expect(store.queryPayloads[0]['session_id']).toBeUndefined();
    expect(store.queryPayloads[0]['client_session_id']).toMatch(/^local_/);
    await expect(page.getByText(/AI processing timed out/i)).toBeVisible();
    await expect.poll(() => localSessionIds(page).then(ids => ids.some(id => id.startsWith('local_')))).toBe(false);
    await expect.poll(() => localSessionIds(page).then(ids => ids.includes(canonicalSessionId))).toBe(true);
    expectForbiddenSessionWrites(store);
  });

  test('Mongo-like history grows only through query append, not transcript replacement', async ({ page }) => {
    const store = new SmokeSessionStore();
    store.seedSession('session_append_only', 'Append Only');
    await prepareChatPage(page, store);

    await selectSession(page, 'Append Only');
    await renameSession(page, 'Append Only', 'Append Only Renamed');
    await (await sendQuery(page, 'append-only smoke query')).finished();

    const messageChangingOperations = store.operations.filter(operation =>
      operation.beforeMessageCount !== undefined
        && operation.afterMessageCount !== undefined
        && operation.beforeMessageCount !== operation.afterMessageCount
    );
    expect(messageChangingOperations.map(operation => operation.type)).toEqual(['query_append']);
    expect(store.queryTextsFor('session_append_only')).toEqual(['append-only smoke query']);
    expect(store.operations.some(operation => operation.type === 'rename' && operation.sessionId === 'session_append_only')).toBe(true);
    expectForbiddenSessionWrites(store);
  });
});

async function prepareChatPage(page: Page, store: SmokeSessionStore): Promise<void> {
  if (!ownerChatRoute) {
    throw new Error('owner_chat route is missing from responsive route matrix');
  }
  await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
  await page.route('**/v1/**', route => store.handleRoute(route));
  await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await expect(page.getByPlaceholder(/ask a question/i)).toBeVisible();
}

async function sendQuery(page: Page, text: string): Promise<QuerySubmission> {
  const requestPromise = page.waitForRequest(request => isQueryRequestFor(request, text));
  const responsePromise = pageQueryResponse(page, text);
  await page.getByPlaceholder(/ask a question/i).fill(text);
  await page.getByRole('button', { name: /send message/i }).click();
  await requestPromise;
  return {
    response: responsePromise,
    finished: () => responsePromise,
  };
}

function pageQueryResponse(page: Page, text: string) {
  return page.waitForResponse(response =>
    isQueryRequestFor(response.request(), text)
  );
}

function isQueryRequestFor(request: Request, text: string): boolean {
  return request.method() === 'POST'
    && new URL(request.url()).pathname.endsWith('/v1/query')
    && (request.postData() || '').includes(text);
}

async function selectSession(page: Page, title: string): Promise<void> {
  await sessionRow(page, title).getByRole('button').first().click();
  await expect(chatMain(page)).toContainText(titleFromQuery(title).split(' ')[0], { timeout: 1000 }).catch(() => undefined);
}

async function renameSession(page: Page, currentTitle: string | RegExp, nextTitle: string): Promise<void> {
  const row = sessionRow(page, currentTitle);
  await row.hover();
  await row.locator('button[title="Rename chat"]').click({ force: true });
  const editor = page.locator('aside input[type="text"]').first();
  await expect(editor).toBeVisible();
  await editor.fill(nextTitle);
  const responsePromise = page.waitForResponse(response =>
    response.request().method() === 'PATCH'
      && new URL(response.url()).pathname.includes('/v1/sessions/')
      && new URL(response.url()).pathname.endsWith('/title')
  );
  await page.locator('aside button[title="Save"]').first().click({ force: true });
  await responsePromise;
  await expect(page.locator('aside')).toContainText(nextTitle);
}

async function deleteSession(page: Page, title: string | RegExp): Promise<void> {
  const row = sessionRow(page, title);
  await row.hover();
  const responsePromise = page.waitForResponse(response =>
    response.request().method() === 'DELETE'
      && new URL(response.url()).pathname.includes('/v1/sessions/')
  );
  await row.locator('button[title="Delete"]').click({ force: true });
  await responsePromise;
}

function sessionRow(page: Page, title: string | RegExp) {
  return page.locator('aside .group').filter({ hasText: title }).first();
}

function chatMain(page: Page) {
  return page.locator('.owner-chat-shell > main');
}

async function localSessionIds(page: Page): Promise<string[]> {
  return page.evaluate(key => {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(parsed) ? parsed.map((session: any) => String(session.id || session.session_id || '')) : [];
    } catch {
      return [];
    }
  }, CHAT_STORAGE_KEY);
}

function expectForbiddenSessionWrites(store: SmokeSessionStore): void {
  const forbidden = store.httpRequests.filter(request =>
    request.method === 'PUT'
      || request.path.includes('/sessions/sync')
      || request.body?.['messages']
  );
  expect(forbidden).toEqual([]);
}

async function json(route: Route, status: number, body: unknown): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

function defaultActiveContext(revision: number): Record<string, any> {
  return {
    mode: 'general',
    documents: { ids: [], labels: [] },
    record: null,
    knowledge: { entry_ids: [], labels: [] },
    origin: null,
    revision,
  };
}

function titleFromQuery(query: string): string {
  const title = String(query || 'New Chat').trim().split(/\s+/).slice(0, 5).join(' ') || 'New Chat';
  return title.length > 30 ? `${title.slice(0, 30)}...` : title;
}

function previewFromMessages(messages: SmokeMessage[]): string | null {
  const content = [...messages].reverse().find(message => message.content.trim())?.content || '';
  return content ? (content.length > 100 ? `${content.slice(0, 100)}...` : content) : null;
}
