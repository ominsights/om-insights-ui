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
