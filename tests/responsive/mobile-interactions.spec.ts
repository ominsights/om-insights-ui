import { expect, test } from '@playwright/test';
import { AUTH_CONTEXTS } from './auth-contexts';
import { installMockApi } from './mock-api';
import type { ResponsiveRouteCase, ResponsiveViewport } from './types';

const mobileViewports: ResponsiveViewport[] = [
  { name: 'iphone-mini', width: 375, height: 812, hasTouch: true, isMobile: true },
  { name: 'ipad-air', width: 820, height: 1180, hasTouch: true, isMobile: false },
];

const workspaceRoute: ResponsiveRouteCase = {
  slug: 'workspace_overview',
  path: '/my/business',
  shell: 'workspace',
  authContext: 'owner-with-business',
  states: ['default'],
};

const chatRoute: ResponsiveRouteCase = {
  slug: 'owner_chat',
  path: '/my/chat',
  shell: 'owner',
  authContext: 'owner-with-business',
  states: ['default'],
};

async function assertNoHorizontalOverflow(page: any): Promise<void> {
  const result = await page.evaluate(() => {
    const overflow = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth;
    return Math.ceil(overflow);
  });

  expect(result).toBeLessThanOrEqual(1);
}

async function rectFor(page: any, selector: string): Promise<DOMRect> {
  return page.locator(selector).first().evaluate((element: Element) => {
    const rect = element.getBoundingClientRect();
    return JSON.parse(JSON.stringify(rect));
  });
}

for (const viewport of mobileViewports) {
  test.describe(`mobile interactions:${viewport.name}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      isMobile: viewport.isMobile,
      hasTouch: viewport.hasTouch,
      storageState: AUTH_CONTEXTS['owner-with-business'].storageStatePath,
    });

    test('workspace drawer opens, exposes navigation, and closes without shifting content', async ({ page }) => {
      await installMockApi(page, workspaceRoute, 'default', false);
      await page.goto(workspaceRoute.path, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle').catch(() => undefined);

      await assertNoHorizontalOverflow(page);
      await page.getByLabel('Toggle workspace menu').click();

      await expect.poll(async () => (await rectFor(page, '.workspace-sidebar')).left).toBeGreaterThanOrEqual(-1);
      await expect(page.locator('.workspace-sidebar').getByRole('link', { name: /projects/i })).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(page.locator('.workspace-sidebar')).not.toHaveClass(/mobile-open/);
      await assertNoHorizontalOverflow(page);
    });

    test('ask ai keeps new chat reachable and chat drawer usable', async ({ page }) => {
      await installMockApi(page, chatRoute, 'default', false);
      await page.goto(chatRoute.path, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle').catch(() => undefined);

      await assertNoHorizontalOverflow(page);
      await expect(page.locator('main').getByRole('button', { name: /new chat/i })).toBeVisible();

      await page.locator('main').getByRole('button', { name: /show chats sidebar/i }).click();
      await expect.poll(async () => (await rectFor(page, '.owner-chat-sidebar')).left).toBeGreaterThanOrEqual(-1);
      await expect(page.locator('.owner-chat-sidebar').getByRole('button', { name: /new chat/i })).toBeVisible();

      await page.locator('main').click({ position: { x: viewport.width - 8, y: 80 } }).catch(() => undefined);
      await assertNoHorizontalOverflow(page);
    });
  });
}
