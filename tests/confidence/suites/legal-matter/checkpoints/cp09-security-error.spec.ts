import { expect, test, type Browser, type Page } from '@playwright/test';
import { accessTokenFromPage } from '../../../framework/browser-auth';
import { readRunState } from '../support/suite-config';
import { type ConsoleIssue, assertNoConsoleErrors, attachConsoleCollector, screenshotEvidence, writeEvidence } from '../support/evidence';
import { ensurePrimaryMatter } from '../seeds/matter-seed';
import { recordCheckpointResult } from '../support/report';

test.describe.configure({ mode: 'serial' });
test.use({ storageState: 'tests/confidence/suites/legal-matter/.auth/owner-with-legal-business.json' });

test.describe('CP9 security and error-state gate', () => {
  test.afterEach(({}, testInfo) => {
    recordCheckpointResult('cp9', testInfo);
  });

  test('guards private matter routes and shows recoverable errors without raw failures', async ({ browser, page }) => {
    test.setTimeout(180_000);
    const checkpoint = 'cp9';
    const state = readRunState();
    const consoleIssues = attachConsoleCollector(page);

    await verifyAuthGuard(browser, checkpoint);
    await verifyUnauthenticatedApiIsRejected(checkpoint);

    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    const token = await accessTokenFromPage(page);
    await ensurePrimaryMatter(token, checkpoint);

    await page.goto('/my/business/vertical/legal/matters/not-real-matter-id', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Matter could not be opened' })).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('body')).toContainText('This matter could not be found for the current workspace.');
    await expect(page.locator('body')).not.toContainText(/Traceback|stack trace|Exception|Internal Server Error/i);
    await screenshotEvidence(page, checkpoint, 'missing-matter-graceful-error.png');

    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Matters' })).toBeVisible({ timeout: 45_000 });
    await page.context().setOffline(true);
    try {
      await page.getByPlaceholder('Search party, court, case number, CNR...').fill(`offline-${state.runId.slice(-6)}`);
      await page.getByRole('button', { name: /^Search$/i }).click();
      await expect(page.getByRole('heading', { name: 'Could not load matters' })).toBeVisible({ timeout: 45_000 });
      await expect(page.locator('body')).toContainText('Failed to load legal matters');
      await screenshotEvidence(page, checkpoint, 'offline-matter-list-error.png');
    } finally {
      await page.context().setOffline(false);
    }

    await page.getByRole('button', { name: /^Retry$/i }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Matters' })).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('body')).not.toContainText('Could not load matters');
    await screenshotEvidence(page, checkpoint, 'offline-retry-recovered.png');

    assertNoUnexpectedConsoleErrors(checkpoint, consoleIssues);
  });
});

async function verifyAuthGuard(browser: Browser, checkpoint: string): Promise<void> {
  const state = readRunState();
  const context = await browser.newContext({
    baseURL: state.uiBaseUrl,
    storageState: { cookies: [], origins: [] },
    viewport: { height: 900, width: 1280 },
  });
  const page = await context.newPage();
  const consoleIssues = attachConsoleCollector(page);
  try {
    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/login(?:\?|$)/, { timeout: 45_000 });
    await expect(page.locator('body')).toContainText(/login|sign in/i);
    await screenshotEvidence(page, checkpoint, 'unauthenticated-guard-login.png');
    assertNoConsoleErrors(checkpoint, consoleIssues);
  } finally {
    await context.close();
  }
}

async function verifyUnauthenticatedApiIsRejected(checkpoint: string): Promise<void> {
  const state = readRunState();
  const response = await fetch(`${state.apiBaseUrl}/businesses/me/verticals/legal/matters?page=1&page_size=25`, {
    headers: { Accept: 'application/json' },
  });
  const text = await response.text();
  writeEvidence(checkpoint, 'unauthenticated-matters-api.api-trace.json', {
    response: parseJson(text),
    status: response.status,
    url: response.url,
  });
  expect([401, 403]).toContain(response.status);
  expect(text).not.toMatch(/Traceback|stack trace|Internal Server Error/i);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function assertNoUnexpectedConsoleErrors(checkpoint: string, issues: ConsoleIssue[]): void {
  const expectedResourceFailures = [
    /Failed to load resource: the server responded with a status of 404/i,
    /Failed to load resource: net::ERR_INTERNET_DISCONNECTED/i,
  ];
  const unexpected = issues.filter(issue => !expectedResourceFailures.some(pattern => pattern.test(issue.text)));
  writeEvidence(checkpoint, 'browser-console-errors.json', {
    expectedResourceFailures: issues.filter(issue => expectedResourceFailures.some(pattern => pattern.test(issue.text))),
    unexpected,
  });
  if (unexpected.length > 0) {
    throw new Error(`${checkpoint} unexpected browser console errors:\n${unexpected.map(issue => `- ${issue.text}`).join('\n')}`);
  }
}
