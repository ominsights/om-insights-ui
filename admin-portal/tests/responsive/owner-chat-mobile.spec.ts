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
});
