import { expect, test } from '@playwright/test';
import { apiRequest } from '../support/api';
import { accessTokenFromPage } from '../../../framework/browser-auth';
import { readRunState } from '../support/suite-config';
import { assertNoConsoleErrors, attachConsoleCollector, screenshotEvidence, writeEvidence } from '../support/evidence';
import { ensurePrimaryMatter } from '../seeds/matter-seed';
import { readMatterStateFilterProof } from '../proofs';
import { recordCheckpointResult } from '../support/report';

const MATTER_LIST_2X_THRESHOLD_MS = 4_000;
const DISPOSED_SEED_COUNT = 24;

test.describe.configure({ mode: 'serial' });
test.use({ storageState: 'tests/confidence/suites/legal-matter/.auth/owner-with-legal-business.json' });

test.describe('CP8 matter state edge gate', () => {
  test.afterEach(({}, testInfo) => {
    recordCheckpointResult('cp8', testInfo);
  });

  test('keeps canonical status filters, court identifiers, and disposed listed dates trustworthy', async ({ page }) => {
    test.setTimeout(300_000);
    const checkpoint = 'cp8';
    const state = readRunState();
    const consoleIssues = attachConsoleCollector(page);

    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    const token = await accessTokenFromPage(page);
    const primaryMatter = await ensurePrimaryMatter(token, checkpoint);
    const primaryDetail = await readMatterApi(token, primaryMatter.matter_id, checkpoint, 'primary-matter-before-cp8');

    const disposedMatters = await seedDisposedMatters(token, checkpoint);
    expect(disposedMatters).toHaveLength(DISPOSED_SEED_COUNT);
    const edgeMatter = disposedMatters[0];
    expect(edgeMatter.status).toBe('disposed');
    expect(edgeMatter.next_date).toBeTruthy();
    expect(edgeMatter.filing_number).toBeTruthy();
    expect(edgeMatter.registration_number).toBeTruthy();

    const stateProof = await readMatterStateFilterProof(
      state,
      checkpoint,
      [primaryDetail.matter_id, ...disposedMatters.map((matter: any) => matter.matter_id)],
      'after-status-edge-seed'
    );
    expect(stateProof.activeMatterCount).toBeGreaterThanOrEqual(1);
    expect(stateProof.disposedMatterCount).toBeGreaterThanOrEqual(DISPOSED_SEED_COUNT);
    expect(stateProof.inactiveMatterCount).toBe(0);
    expect(stateProof.matters).toHaveLength(DISPOSED_SEED_COUNT + 1);

    const listStartedAt = Date.now();
    const listResponse = await apiRequest('/businesses/me/verticals/legal/matters?page=1&page_size=25', {
      checkpoint,
      name: 'matter-list-25-performance',
      token,
    });
    const listDurationMs = Date.now() - listStartedAt;
    writeEvidence(checkpoint, 'matter-list-25.performance.json', { durationMs: listDurationMs });
    expect(listDurationMs).toBeLessThan(MATTER_LIST_2X_THRESHOLD_MS);
    expect(listResponse?.data?.matters || listResponse?.matters).toHaveLength(25);

    await expectListSearchFinds(token, checkpoint, edgeMatter.case_number, edgeMatter.matter_id, 'case-number-search');
    await expectListSearchFinds(token, checkpoint, edgeMatter.filing_number, edgeMatter.matter_id, 'filing-number-search');
    await expectListSearchFinds(token, checkpoint, edgeMatter.registration_number, edgeMatter.matter_id, 'registration-number-search');
    await expectListSearchFinds(token, checkpoint, primaryDetail.cnr_number, primaryDetail.matter_id, 'cnr-search');
    await expectListSearchFinds(token, checkpoint, primaryDetail.petitioners?.[0], primaryDetail.matter_id, 'party-search');

    const invalidStatus = await fetch(
      `${state.apiBaseUrl}/businesses/me/verticals/legal/matters?status=archived&page=1&page_size=25`,
      { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } }
    );
    const invalidStatusText = await invalidStatus.text();
    writeEvidence(checkpoint, 'archived-status-rejected.api-trace.json', {
      response: parseJson(invalidStatusText),
      status: invalidStatus.status,
      url: invalidStatus.url,
    });
    expect(invalidStatus.status).toBe(422);

    const routeStartedAt = Date.now();
    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Matters' })).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('body')).toContainText(primaryDetail.title, { timeout: 45_000 });
    writeEvidence(checkpoint, 'matter-list-ui-route-load.performance.json', { durationMs: Date.now() - routeStartedAt });

    const uiStartedAt = Date.now();
    const reloadResponse = page.waitForResponse(
      response => response.request().method() === 'GET' && response.url().includes('/businesses/me/verticals/legal/matters?'),
      { timeout: 30_000 }
    );
    await page.getByRole('button', { name: /^Search$/i }).click();
    const response = await reloadResponse;
    await expect(page.locator('body')).toContainText(primaryDetail.title, { timeout: 45_000 });
    expect(response.ok()).toBe(true);
    const uiDurationMs = Date.now() - uiStartedAt;
    writeEvidence(checkpoint, 'matter-list-ui-25.performance.json', { durationMs: uiDurationMs });
    expect(uiDurationMs).toBeLessThan(MATTER_LIST_2X_THRESHOLD_MS);

    const statusOptions = await page.getByLabel('Matter status').locator('option').allTextContents();
    expect(statusOptions.map(option => option.trim())).toEqual(['All statuses', 'Active', 'Stayed', 'Disposed']);
    expect(statusOptions.join(' ')).not.toMatch(/archived/i);

    await page.getByLabel('Matter status').selectOption('disposed');
    await expect(page).toHaveURL(/status=disposed/, { timeout: 30_000 });
    await expect(page.locator('body')).toContainText(edgeMatter.title, { timeout: 45_000 });
    await expect(page.locator('body')).not.toContainText(primaryDetail.title);
    await expect(page.locator('body')).toContainText(/Disposed/i);
    await expect(page.locator('body')).toContainText(/Listed:/i);
    await screenshotEvidence(page, checkpoint, 'disposed-filter-listed-date.png');

    await page.getByLabel('Matter status').selectOption('');
    await page.getByPlaceholder('Search party, court, case number, CNR...').fill(edgeMatter.filing_number);
    await page.getByRole('button', { name: /^Search$/i }).click();
    await expect(page.locator('body')).toContainText(edgeMatter.title, { timeout: 45_000 });
    await expect(page.locator('body')).toContainText(edgeMatter.filing_number);
    await screenshotEvidence(page, checkpoint, 'filing-number-search-ui.png');

    assertNoConsoleErrors(checkpoint, consoleIssues);
  });
});

async function seedDisposedMatters(token: string, checkpoint: string): Promise<any[]> {
  const state = readRunState();
  const created: any[] = [];
  for (let index = 0; index < DISPOSED_SEED_COUNT; index += 1) {
    const suffix = `${state.runId.slice(-6)}-${String(index + 1).padStart(2, '0')}`;
    const response = await apiRequest('/businesses/me/verticals/legal/matters', {
      body: {
        case_number: `LMC-OS-${suffix}`,
        client_name: `CP8 Client ${suffix}`,
        client_role: 'petitioner',
        court_name: 'Civil Judge Junior Division, Pune',
        court_type: 'district_court',
        filing_number: `LMC-FILING-${suffix}`,
        matter_type: 'litigation',
        next_date: nextMonthDate(index + 1),
        opponent_name: `CP8 Opponent ${suffix}`,
        petitioners: [`CP8 Client ${suffix}`],
        registration_number: `LMC-REG-${suffix}`,
        respondents: [`CP8 Opponent ${suffix}`],
        status: 'disposed',
        title: `CP8 disposed edge ${suffix}`,
      },
      method: 'POST',
      token,
    });
    created.push(response?.data?.matter || response?.matter);
  }
  writeEvidence(checkpoint, 'disposed-matter-seed.api-trace.json', {
    count: created.length,
    matter_ids: created.map(matter => matter.matter_id),
    statuses: created.map(matter => matter.status),
  });
  return created;
}

async function expectListSearchFinds(
  token: string,
  checkpoint: string,
  query: string | null | undefined,
  expectedMatterId: string,
  name: string
): Promise<void> {
  expect(query, `${name} query must exist`).toBeTruthy();
  const response = await apiRequest(
    `/businesses/me/verticals/legal/matters?q=${encodeURIComponent(String(query))}&page=1&page_size=25`,
    { checkpoint, name, token }
  );
  const matters = response?.data?.matters || response?.matters || [];
  expect(matters.map((matter: any) => matter.matter_id)).toContain(expectedMatterId);
}

async function readMatterApi(token: string, matterId: string, checkpoint: string, name: string): Promise<any> {
  const response = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}`, {
    checkpoint,
    name,
    token,
  });
  return response?.data?.matter || response?.matter;
}

function nextMonthDate(offsetDays: number): string {
  const today = new Date();
  const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, Math.min(offsetDays, 24));
  return nextMonth.toISOString().slice(0, 10);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
