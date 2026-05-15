import { expect, test } from '@playwright/test';
import { AUTH_CONTEXTS } from './auth-contexts';
import { installMockApi } from './mock-api';
import { parseResponsiveArgs } from './args';
import { RESPONSIVE_ROUTES } from './routes';
import { RESPONSIVE_VIEWPORTS } from './viewports';

const args = parseResponsiveArgs();
const workspaceRoute = RESPONSIVE_ROUTES.find(route => route.slug === 'workspace_overview');
const androidLarge = RESPONSIVE_VIEWPORTS.find(viewport => viewport.name === 'android-large');

async function overflowAmount(page: any): Promise<number> {
  return page.evaluate(() => {
    const root = document.documentElement;
    const body = document.body;
    return Math.max(root.scrollWidth, body.scrollWidth) - window.innerWidth;
  });
}

test.describe('workspace mobile drawer', () => {
  test.use({
    viewport: { width: androidLarge?.width ?? 412, height: androidLarge?.height ?? 915 },
    isMobile: true,
    hasTouch: true,
    userAgent: androidLarge?.userAgent,
    storageState: AUTH_CONTEXTS['owner-with-business'].storageStatePath,
  });

  test('opens and closes the workspace drawer on Android-sized screens', async ({ page }) => {
    if (!workspaceRoute) {
      throw new Error('workspace_overview route is missing from responsive route matrix');
    }

    if (args.mode === 'mock') {
      await installMockApi(page, workspaceRoute, 'default', args.warnUnmatched);
    }

    await page.goto(workspaceRoute.path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);

    await expect(page.getByRole('button', { name: /toggle workspace menu/i })).toBeVisible();
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);

    await page.getByRole('button', { name: /toggle workspace menu/i }).click();
    await expect(page.getByRole('button', { name: /close workspace menu/i })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Projects', exact: true })).toBeVisible();
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);

    await page.getByRole('button', { name: /close workspace menu/i }).click();
    await expect(page.getByRole('button', { name: /toggle workspace menu/i })).toBeVisible();
    expect(await overflowAmount(page)).toBeLessThanOrEqual(1);
  });
});
