import { expect, test } from '@playwright/test';
import { AUTH_CONTEXTS } from './auth-contexts';
import { installMockApi } from './mock-api';
import { parseResponsiveArgs } from './args';
import { RESPONSIVE_ROUTES } from './routes';
import { RESPONSIVE_VIEWPORTS } from './viewports';

const args = parseResponsiveArgs();
const ownerChatRoute = RESPONSIVE_ROUTES.find(route => route.slug === 'owner_chat');
const androidLarge = RESPONSIVE_VIEWPORTS.find(viewport => viewport.name === 'android-large');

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

  test('matter selector shows matters only', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await page.getByRole('button', { name: /select matter/i }).click();
    const matterPicker = page.locator('app-responsive-overlay').filter({ hasText: 'Select matter' });

    await expect(matterPicker.getByRole('button', { name: /Alpha Recovery Matter/i })).toBeVisible();
    await expect(matterPicker.getByRole('button', { name: /Bravo Injunction Matter/i })).toBeVisible();
    await expect(matterPicker).not.toContainText('Project');
    await expect(matterPicker).not.toContainText('Workspace');
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);
  });

  test('composer keeps matter, document, and tool selections together', async ({ page }) => {
    if (!ownerChatRoute) {
      throw new Error('owner_chat route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, ownerChatRoute, 'default', args.warnUnmatched);
    }

    await page.goto(ownerChatRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await page.getByRole('button', { name: /select matter/i }).click();
    const matterPicker = page.locator('app-responsive-overlay').filter({ hasText: 'Select matter' });
    await matterPicker.getByRole('button', { name: /Alpha Recovery Matter/i }).click();
    await expect(page.getByText('Alpha Recovery Matter')).toBeVisible();

    await page.getByRole('button', { name: /select tools/i }).click();
    const toolPicker = page.locator('app-responsive-overlay').filter({ hasText: 'Select tools' });
    const documentTool = toolPicker.getByRole('button', { name: /Document Evidence Synthesizer With Long Name/i });
    await expect(documentTool).toBeEnabled();
    await documentTool.click();
    await expect(page.getByText('Document Evidence Synthesizer With Long Name')).toBeVisible();
    await expect(page.getByText('Alpha Recovery Matter')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: /attach document/i }).click();
    const documentPicker = page.locator('app-responsive-overlay').filter({ hasText: 'Select document' });
    await documentPicker.getByRole('button', { name: /Strategic Operating Agreement/i }).click();

    await expect(page.getByText('Alpha Recovery Matter')).toBeVisible();
    await expect(page.getByText('Document Evidence Synthesizer With Long Name')).toBeVisible();
    await expect(page.getByText(/Strategic Operating/i)).toBeVisible();
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);
  });
});
