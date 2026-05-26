import { expect, test } from '@playwright/test';
import { apiRequest } from '../support/api';
import { accessTokenFromPage } from '../../../framework/browser-auth';
import { readRunState } from '../support/suite-config';
import { assertNoConsoleErrors, attachConsoleCollector, screenshotEvidence, writeEvidence } from '../support/evidence';
import { readMongoProof } from '../proofs';
import { recordCheckpointResult } from '../support/report';

test.describe.configure({ mode: 'serial' });
test.use({ storageState: 'tests/confidence/suites/legal-matter/.auth/owner-with-legal-business.json' });

test.describe('CP1 auth and legal workspace gate', () => {
  test.afterEach(({}, testInfo) => {
    recordCheckpointResult('cp1', testInfo);
  });

  test('authenticated lawyer can reach dashboard, workspace, and legal matters', async ({ page }) => {
    const checkpoint = 'cp1';
    const state = readRunState();
    const consoleIssues = attachConsoleCollector(page);

    await page.goto('/my/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await expect(page).toHaveURL(/\/my\/dashboard/);
    await expect(page.locator('body')).not.toContainText(/Sign In/i);
    await expect(page.locator('body')).toContainText(/Next best actions|Critical attention|No critical attention/i);
    await screenshotEvidence(page, checkpoint, 'dashboard.png');

    const me = await apiRequest('/auth/me', {
      checkpoint,
      name: 'auth-me',
      token: await accessTokenFromPage(page),
    });
    const business = await apiRequest('/businesses/me', {
      checkpoint,
      name: 'businesses-me',
      token: await accessTokenFromPage(page),
    });
    writeEvidence(checkpoint, 'account-contract.json', { business, me });
    expect((me?.data?.user || me?.user)?.email).toBe(state.ownerEmail);

    await page.goto('/my/business', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await expect(page).toHaveURL(/\/my\/business$/);
    await expect(page.locator('body')).toContainText(state.qaBusinessName);
    await expect(page.locator('body')).toContainText(/Workspace Overview/i);
    await screenshotEvidence(page, checkpoint, 'workspace-overview.png');

    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await expect(page).toHaveURL(/\/my\/business\/vertical\/legal\/matters/);
    await expect(page.locator('body')).toContainText(/Matters/i);
    await expect(page.locator('body')).toContainText(/Import CNR|New Matter|Add matter/i);
    await screenshotEvidence(page, checkpoint, 'legal-matters.png');

    await readMongoProof(state, checkpoint);
    assertNoConsoleErrors(checkpoint, consoleIssues);
  });

  test('mobile workspace navigation opens and reaches legal matters', async ({ page }) => {
    const checkpoint = 'cp1';
    const state = readRunState();
    const consoleIssues = attachConsoleCollector(page);
    await page.setViewportSize({ height: 812, width: 375 });

    await page.goto('/my/business', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await expect(page.getByRole('button', { name: /toggle workspace menu/i })).toBeVisible();
    await expect(page.locator('body')).toContainText(state.qaBusinessName);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);

    await page.getByRole('button', { name: /toggle workspace menu/i }).click();
    await expect(page.getByRole('link', { name: /^Matters$/i })).toBeVisible();
    await page.getByRole('link', { name: /^Matters$/i }).click();
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await expect(page).toHaveURL(/\/my\/business\/vertical\/legal\/matters/);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
    await screenshotEvidence(page, checkpoint, 'mobile-legal-matters.png');
    assertNoConsoleErrors(checkpoint, consoleIssues);
  });
});

async function horizontalOverflow(page: any): Promise<number> {
  return page.evaluate(() => {
    const root = document.documentElement;
    const body = document.body;
    return Math.max(root.scrollWidth, body.scrollWidth) - window.innerWidth;
  });
}
