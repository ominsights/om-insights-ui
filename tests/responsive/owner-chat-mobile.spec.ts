import { expect, test } from '@playwright/test';
import { AUTH_CONTEXTS } from './auth-contexts';
import { installMockApi } from './mock-api';
import { parseResponsiveArgs } from './args';
import { RESPONSIVE_ROUTES } from './routes';
import { RESPONSIVE_VIEWPORTS } from './viewports';

const args = parseResponsiveArgs();
const ownerChatRoute = RESPONSIVE_ROUTES.find(route => route.slug === 'owner_chat');
const androidLarge = RESPONSIVE_VIEWPORTS.find(viewport => viewport.name === 'android-large');
// Single-row composer textarea is about 56px with current padding; keep a generous
// ceiling so this catches expanded empty states without tying the test to pixels.
const COMPACT_TEXTAREA_MAX_HEIGHT = 72;

async function overflowAmount(page: any): Promise<number> {
  return page.evaluate(() => {
    const root = document.documentElement;
    const body = document.body;
    return Math.max(root.scrollWidth, body.scrollWidth) - window.innerWidth;
  });
}

function chatToggleLocator(page: any) {
  return page.getByRole('button', { name: /(Show chats sidebar|Hide chats sidebar|Show chats|Hide chats)/i });
}

function queryRequest(page: any) {
  return page.waitForRequest((request: any) =>
    request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/v1/query')
  );
}

test.describe('owner chat mobile drawer', () => {
  test.use({
    viewport: { width: androidLarge?.width ?? 412, height: androidLarge?.height ?? 915 },
    isMobile: true,
    hasTouch: true,
    userAgent: androidLarge?.userAgent,
    storageState: AUTH_CONTEXTS['owner-with-business'].storageStatePath,
  });

  test('opens and closes the chat drawer on Android-sized screens', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await expect(chatToggleLocator(page)).toBeVisible();
    await expect(page.getByRole('button', { name: /new chat/i })).toBeVisible();
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);

    await chatToggleLocator(page).click();
    await expect(page.getByRole('button', { name: /close chats/i })).toBeVisible();
    await expect(page.locator('aside').getByRole('button', { name: /new chat/i })).toBeVisible();
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);

    await page.getByRole('button', { name: /close chats/i }).click();
    await expect(chatToggleLocator(page)).toBeVisible();
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);
  });

  test('successful empty backend session list does not resurrect stale browser cache', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    await page.addInitScript(() => {
      localStorage.setItem('om_chat_sessions:user_owner_001:biz_demo_001', JSON.stringify([
        {
          id: 'stale_local_session',
          title: 'Stale Local Only Session',
          messages: [],
          createdAt: '2026-05-01T00:00:00.000Z',
          updatedAt: '2026-05-01T00:00:00.000Z',
          surface: 'ask_ai',
        },
      ]));
    });

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
      await page.route('**/v1/sessions*', async (route) => {
        const url = new URL(route.request().url());
        if (route.request().method() === 'GET' && url.pathname.endsWith('/v1/sessions')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, sessions: [], total: 0 }),
          });
          return;
        }
        await route.fallback();
      });
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await expect(page.getByText(/Stale Local Only Session/i)).not.toBeVisible();
    await expect(page.getByRole('button', { name: /new chat/i })).toBeVisible();
  });

  test('add context opens record picker with workspace projects and active vertical records', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await page.getByRole('button', { name: /add context/i }).click();
    const contextMenu = page.locator('app-responsive-overlay').filter({ hasText: 'Add context' });
    await expect(contextMenu.getByRole('button', { name: /use a record/i })).toBeVisible();

    await contextMenu.getByRole('button', { name: /use a record/i }).click();
    const recordPicker = page.locator('app-responsive-overlay').filter({ hasText: 'Select record' });

    await expect(recordPicker.getByRole('button', { name: /Default Workspace With Long Project Name/i })).toBeVisible();
    await expect(recordPicker.getByRole('button', { name: /Ramisetty Srinivasa Rao/i })).toBeVisible();
    await expect(recordPicker.getByRole('button', { name: /Bravo Injunction Matter/i })).toBeVisible();
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);
  });

  test('route-scoped matter chat keeps record scope across follow-up turns', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(`${ownerChatRoute.path}?matter_id=matter_alpha&matter_title=Alpha%20Recovery%20Matter&linked_documents=0`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await expect(page.getByText(/Using matter: Alpha Recovery Matter/i)).toBeVisible();

    const composer = page.getByPlaceholder(/ask a question/i);
    await composer.fill('Who is respondent 2?');
    let requestPromise = queryRequest(page);
    await page.getByRole('button', { name: /send message/i }).click();
    let payload = (await requestPromise).postDataJSON();

    expect(payload.record_scope).toBeUndefined();
    expect(payload.session_id).toBeUndefined();
    expect(payload.client_session_id).toMatch(/^local_/);
    expect(String(payload.session_id || '')).not.toContain('record_chat_legal_matter_matter_alpha');
    expect(payload.selected_context).toMatchObject({
      action: 'replace',
      mode: 'record',
      record: { domain: 'legal', kind: 'matter', id: 'matter_alpha' },
    });
    await expect(page.getByText(/Using matter: Alpha Recovery Matter/i)).toBeVisible();
    await expect(page).toHaveURL(/matter_id=matter_alpha/);

    await composer.fill('What about respondent 1?');
    requestPromise = queryRequest(page);
    await page.getByRole('button', { name: /send message/i }).click();
    payload = (await requestPromise).postDataJSON();

    expect(payload.record_scope).toBeUndefined();
    expect(payload.session_id).toBe('session_responsive_mock');
    expect(payload.client_session_id).toBeUndefined();
    expect(String(payload.session_id || '')).not.toContain('record_chat_legal_matter_matter_alpha');
    expect(payload.selected_context).toMatchObject({
      action: 'replace',
      mode: 'record',
      record: { domain: 'legal', kind: 'matter', id: 'matter_alpha' },
      expected_scope_revision: 1,
    });
  });

  test('clearing route-scoped matter returns the next submit to general chat', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(`${ownerChatRoute.path}?matter_id=matter_alpha&matter_title=Alpha%20Recovery%20Matter&linked_documents=0`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await expect(page.getByText(/Using matter: Alpha Recovery Matter/i)).toBeVisible();

    await page.getByRole('button', { name: /remove selected matter/i }).click();
    await expect(page.getByText(/Using matter: Alpha Recovery Matter/i)).not.toBeVisible();
    await expect(page).not.toHaveURL(/matter_id=/);

    await page.getByPlaceholder(/ask a question/i).fill('Give me a general update');
    const requestPromise = queryRequest(page);
    await page.getByRole('button', { name: /send message/i }).click();
    const payload = (await requestPromise).postDataJSON();

    expect(payload.record_scope).toBeUndefined();
    expect(String(payload.session_id || '')).not.toContain('record_chat_legal_matter_matter_alpha');
    expect(payload.selected_context).toMatchObject({ action: 'clear', mode: 'general' });

    await expect(page.getByPlaceholder(/ask a question/i)).toHaveValue('');
    await page.getByPlaceholder(/ask a question/i).fill('Continue generally');
    const followUpRequestPromise = queryRequest(page);
    await page.getByRole('button', { name: /send message/i }).click();
    const followUpPayload = (await followUpRequestPromise).postDataJSON();

    expect(followUpPayload.selected_context).toBeUndefined();
  });

  test('scope conflict updates the retry snapshot to the latest canonical session scope', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    const payloads: Record<string, any>[] = [];
    await page.route('**/v1/query', async route => {
      const payload = route.request().postDataJSON();
      payloads.push(payload);
      if (payloads.length === 1) {
        await route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            data: null,
            message: 'This chat context changed in another tab. Review the active context and try again.',
            error: {
              code: 'SESSION_SCOPE_CHANGED',
              message: 'This chat context changed in another tab. Review the active context and try again.',
              details: {
                session_id: 'session_conflict_recovered',
                scope_revision: 7,
                active_context: {
                  mode: 'record',
                  revision: 7,
                  record: {
                    domain: 'legal',
                    kind: 'matter',
                    id: 'matter_alpha',
                    label: 'Alpha Recovery Matter',
                    linked_document_count: 2,
                  },
                  documents: { ids: [], labels: [] },
                  knowledge: { entry_ids: [], labels: [] },
                  origin: 'record_route',
                },
              },
            },
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            schema_version: 'query_response.v1',
            request_id: 'req_retry_recovered',
            trace_id: 'trace_retry_recovered',
            session_id: 'session_conflict_recovered',
            active_context: {
              mode: 'record',
              revision: 8,
              record: {
                domain: 'legal',
                kind: 'matter',
                id: 'matter_alpha',
                label: 'Alpha Recovery Matter',
                linked_document_count: 2,
              },
              documents: { ids: [], labels: [] },
              knowledge: { entry_ids: [], labels: [] },
              origin: 'record_route',
            },
            scope_revision: 8,
            response: 'Recovered with latest scope.',
            response_mode: 'detailed',
            tools_used: [],
            sources: [],
            execution_warnings: [],
            structured_data: null,
          },
        }),
      });
    });

    await page.goto(`${ownerChatRoute.path}?matter_id=matter_alpha&matter_title=Alpha%20Recovery%20Matter&linked_documents=0`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await page.getByPlaceholder(/ask a question/i).fill('Who is respondent 2?');
    await page.getByRole('button', { name: /send message/i }).click();
    await expect(page.getByText(/This chat context changed in another tab/i)).toBeVisible();

    await page.getByRole('button', { name: /try this query again/i }).click();
    await expect(page.getByText(/Recovered with latest scope/i)).toBeVisible();

    expect(payloads[1]['session_id']).toBe('session_conflict_recovered');
    expect(payloads[1]['client_session_id']).toBeUndefined();
    expect(payloads[1]['selected_context']).toMatchObject({
      action: 'replace',
      mode: 'record',
      expected_scope_revision: 7,
      record: { domain: 'legal', kind: 'matter', id: 'matter_alpha' },
    });

    await page.getByPlaceholder(/ask a question/i).fill('Continue with the same matter');
    const nextScopedRequestPromise = queryRequest(page);
    await page.getByRole('button', { name: /send message/i }).click();
    const nextScopedPayload = (await nextScopedRequestPromise).postDataJSON();

    expect(nextScopedPayload.session_id).toBe('session_conflict_recovered');
    expect(nextScopedPayload.client_session_id).toBeUndefined();
    expect(nextScopedPayload.selected_context).toMatchObject({
      action: 'replace',
      mode: 'record',
      expected_scope_revision: 8,
      record: { domain: 'legal', kind: 'matter', id: 'matter_alpha' },
    });
  });

  test('composer keeps selected tools readable when scope switches from record to document', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await page.getByRole('button', { name: /add context/i }).click();
    await page.locator('app-responsive-overlay').filter({ hasText: 'Add context' }).getByRole('button', { name: /use a record/i }).click();
    const recordPicker = page.locator('app-responsive-overlay').filter({ hasText: 'Select record' });
    await recordPicker.getByRole('button', { name: /Ramisetty Srinivasa Rao/i }).click();
    await expect(page.getByText(/Using matter: Ramisetty Srinivasa Rao/i)).toBeVisible();

    await page.getByRole('button', { name: /add context/i }).click();
    await page.locator('app-responsive-overlay').filter({ hasText: 'Add context' }).getByRole('button', { name: /use tools/i }).dispatchEvent('click');
    const toolPicker = page.locator('app-responsive-overlay').filter({ hasText: 'Select tools' });
    const documentTool = toolPicker.getByRole('button', { name: /Document Evidence Synthesizer With Long Name/i });
    await expect(documentTool).toBeEnabled();
    await documentTool.click();
    await expect(page.getByText('Document Evidence Synthesizer With Long Name')).toBeVisible();
    await expect(page.getByText(/Using matter: Ramisetty Srinivasa Rao/i)).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: /add context/i }).click();
    await page.locator('app-responsive-overlay').filter({ hasText: 'Add context' }).getByRole('button', { name: /use a document/i }).dispatchEvent('click');
    const documentPicker = page.locator('app-responsive-overlay').filter({ hasText: 'Use a document' });
    await expect(documentPicker.getByText(/Choose one document/i)).toBeVisible();
    await expect(documentPicker.getByText(/Search workspace documents/i)).toBeVisible();
    await expect(documentPicker.getByText(/auto-detect/i)).not.toBeVisible();
    await documentPicker.getByRole('button', { name: /Strategic Operating Agreement/i }).click();

    await expect(page.getByText('Using matter: Alpha Recovery Matter')).not.toBeVisible();
    await expect(page.getByText('Document Evidence Synthesizer With Long Name')).toBeVisible();
    await expect(page.getByTitle(/Strategic Operating Agreement/i).first()).toBeVisible();

    await page.getByRole('button', { name: /add context/i }).click();
    await page.locator('app-responsive-overlay').filter({ hasText: 'Add context' }).getByRole('button', { name: /use a document/i }).dispatchEvent('click');
    await page.locator('app-responsive-overlay').filter({ hasText: 'Use a document' }).getByRole('button', { name: /^Close$/i }).click();
    await expect(page.locator('app-responsive-overlay').filter({ hasText: 'Use a document' })).not.toBeVisible();
    await expect(page.getByTitle(/Strategic Operating Agreement/i).first()).toBeVisible();
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);
  });

  test('unscoped document-backed query asks before calling query endpoint', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    let queryCalls = 0;
    page.on('request', request => {
      if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/v1/query')) {
        queryCalls += 1;
      }
    });

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await page.getByPlaceholder(/ask a question/i).fill('Summarize my contract risks');
    await page.getByRole('button', { name: /send message/i }).click();

    await expect(page.getByText(/Should I answer generally/i)).toBeVisible();
    await page.waitForTimeout(150);
    expect(queryCalls).toBe(0);

    const requestPromise = queryRequest(page);
    await page.getByRole('button', { name: /answer generally/i }).click();
    const request = await requestPromise;
    const payload = request.postDataJSON();
    expect(payload.metadata).toBeUndefined();
    expect(payload.active_tools).toBeUndefined();
    expect(payload.selected_tools || []).not.toContain('document_search');
    expect(payload.selected_context).toBeUndefined();
  });

  test('editing after scope clarification clears the stale clarification', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    const composer = page.getByPlaceholder(/ask a question/i);
    await composer.fill('Summarize my contract risks');
    await page.getByRole('button', { name: /send message/i }).click();
    await expect(page.getByText(/Should I answer generally/i)).toBeVisible();

    await composer.fill('Give me a general business update');
    await expect(page.getByText(/Should I answer generally/i)).not.toBeVisible();

    const requestPromise = queryRequest(page);
    await page.getByRole('button', { name: /send message/i }).click();
    const payload = (await requestPromise).postDataJSON();
    expect(payload.query).toBe('Give me a general business update');
  });

  test('choose context from clarification keeps the context menu open', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await page.getByPlaceholder(/ask a question/i).fill('Summarize my contract risks');
    await page.getByRole('button', { name: /send message/i }).click();
    await expect(page.getByText(/Should I answer generally/i)).toBeVisible();

    await page.getByRole('button', { name: /choose context/i }).click();
    const contextMenu = page.locator('app-responsive-overlay').filter({ hasText: 'Add context' });

    await expect(contextMenu.getByRole('button', { name: /use a document/i })).toBeVisible();
    await expect(page.getByPlaceholder(/ask a question/i)).toHaveValue('Summarize my contract risks');
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);
  });

  test('workspace clarification sends explicit workspace search intent', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await page.getByPlaceholder(/ask a question/i).fill('Summarize my contract risks');
    await page.getByRole('button', { name: /send message/i }).click();
    await expect(page.getByText(/Should I answer generally/i)).toBeVisible();

    const requestPromise = queryRequest(page);
    await page.getByRole('button', { name: /search workspace documents/i }).click();
    const payload = (await requestPromise).postDataJSON();

    expect(payload.metadata).toBeUndefined();
    expect(payload.selected_context).toMatchObject({
      action: 'replace',
      mode: 'workspace',
      origin: 'workspace_toggle',
    });
    expect(payload.selected_tools).toContain('document_search');
  });

  test('mode selector maps to response_mode', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await page.getByRole('button', { name: /^Brief$/i }).click();
    await page.getByPlaceholder(/ask a question/i).fill('Give me a quick business update');

    const requestPromise = queryRequest(page);
    await page.getByRole('button', { name: /send message/i }).click();
    const payload = (await requestPromise).postDataJSON();

    expect(payload.response_mode).toBe('summary');
  });
});

test.describe('owner chat desktop composer', () => {
  test.use({
    viewport: { width: 1280, height: 900 },
    storageState: AUTH_CONTEXTS['owner-with-business'].storageStatePath,
  });

  test('add context opens as a desktop composer popover', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await page.getByRole('button', { name: /add context/i }).click();
    const contextMenu = page.locator('app-responsive-overlay').filter({ hasText: 'Add context' });

    await expect(contextMenu.getByRole('button', { name: /use a document/i })).toBeVisible();
    await expect(contextMenu.getByRole('button', { name: /use a record/i })).toBeVisible();
    await expect(contextMenu.getByRole('button', { name: /search workspace documents/i })).toBeVisible();
    await expect(contextMenu.getByRole('button', { name: /use tools/i })).toBeVisible();
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);
  });

  test('empty composer stays compact and grows with multiline input', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    const composer = page.getByPlaceholder(/ask a question/i);
    await expect(page.getByRole('button', { name: /^Ask generally$/i })).not.toBeVisible();

    const initialBox = await composer.boundingBox();
    expect(initialBox?.height || 0).toBeLessThanOrEqual(COMPACT_TEXTAREA_MAX_HEIGHT);

    await composer.fill('Review the uploaded material\nList the key dates\nIdentify open risks\nSuggest next steps');
    const grownBox = await composer.boundingBox();

    expect(grownBox?.height || 0).toBeGreaterThan((initialBox?.height || 0) + 12);
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);
  });

  test('multiline composer collapses after submit', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    const composer = page.getByPlaceholder(/ask a question/i);
    const initialBox = await composer.boundingBox();

    await composer.fill('Give me a quick business update\nInclude priorities\nKeep it brief\nSuggest the next action');
    const grownBox = await composer.boundingBox();
    expect(grownBox?.height || 0).toBeGreaterThan((initialBox?.height || 0) + 12);

    const requestPromise = queryRequest(page);
    await page.getByRole('button', { name: /send message/i }).click();
    await requestPromise;

    await expect(composer).toHaveValue('');
    await expect.poll(async () => (await composer.boundingBox())?.height || 0).toBeLessThanOrEqual(COMPACT_TEXTAREA_MAX_HEIGHT);
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);
  });
});
