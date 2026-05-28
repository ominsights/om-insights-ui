import { expect, test } from '@playwright/test';
import { apiRequest } from '../support/api';
import { accessTokenFromPage } from '../../../framework/browser-auth';
import { readRunState } from '../support/suite-config';
import { assertNoConsoleErrors, attachConsoleCollector, screenshotEvidence, writeEvidence } from '../support/evidence';
import { readMatterImportProof } from '../proofs';
import { recordCheckpointResult } from '../support/report';

test.describe.configure({ mode: 'serial' });
test.use({ storageState: 'tests/confidence/suites/legal-matter/.auth/owner-with-legal-business.json' });

test.describe('CP2 matter import and create gate', () => {
  test.afterEach(({}, testInfo) => {
    recordCheckpointResult('cp2', testInfo);
  });

  test('imports primary CNR through UI and verifies API, Mongo, timeline, and ledger sinks', async ({ page }) => {
    test.setTimeout(240_000);
    const checkpoint = 'cp2';
    const state = readRunState();
    const consoleIssues = attachConsoleCollector(page);

    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await expect(page.getByRole('heading', { name: /^Matters$/i })).toBeVisible();

    await page.getByRole('button', { name: /Import CNR/i }).first().click();
    let cnrInput = page.getByPlaceholder(/Enter CNR number/i);
    await expect(cnrInput).toBeVisible();

    await cnrInput.fill('NOTACNR');
    await page.getByRole('button', { name: /^Preview Import$/i }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: /No court record|could not be imported|Check/i }).first()
    ).toBeVisible({ timeout: 45_000 });
    await screenshotEvidence(page, checkpoint, 'invalid-cnr.png');

    await page.getByRole('button', { name: /Close CNR import/i }).click();
    await page.getByRole('button', { name: /Import CNR/i }).first().click();
    cnrInput = page.getByPlaceholder(/Enter CNR number/i);
    await cnrInput.fill(state.primaryCnr);
    await page.getByRole('button', { name: /^Preview Import$/i }).click();
    await waitForImportPreview(page);
    await expect(page.locator('body')).toContainText(state.primaryCnr);
    await screenshotEvidence(page, checkpoint, 'cnr-preview.png');

    await page.getByRole('button', { name: /Save imported matter/i }).click();
    await page.waitForURL(/\/my\/business\/vertical\/legal\/matters\/[^/?#]+/, { timeout: 60_000 });
    const matterId = matterIdFromUrl(page.url());
    writeEvidence(checkpoint, 'imported-matter-id.json', { matterId });
    await screenshotEvidence(page, checkpoint, 'imported-matter-detail.png');

    const token = await accessTokenFromPage(page);
    const matterResponse = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}`, {
      checkpoint,
      name: 'matter-detail',
      token,
    });
    const timelineResponse = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}/timeline`, {
      checkpoint,
      name: 'matter-timeline',
      token,
    });
    const sourceSnapshotResponse = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}/source-snapshot`, {
      checkpoint,
      name: 'source-snapshot',
      token,
    });
    writeEvidence(checkpoint, 'api-import-proof.json', {
      matterResponse,
      sourceSnapshotResponse,
      timelineResponse,
    });

    const matter = matterResponse?.data?.matter || matterResponse?.matter;
    const timelineEvents = timelineResponse?.data?.timeline_events || timelineResponse?.timeline_events || [];
    const sourceSnapshot = sourceSnapshotResponse?.data?.source_snapshot || sourceSnapshotResponse?.source_snapshot;
    expect(matter?.cnr_number).toBe(state.primaryCnr);
    expect(matter?.matter_id).toBe(matterId);
    expect(timelineEvents.length).toBeGreaterThan(0);
    expect(sourceSnapshot?.matter?.cnr_number || matter?.cnr_number).toBe(state.primaryCnr);

    const mongoProof = await readMatterImportProof(state, checkpoint, matterId);
    expect(mongoProof.matter?.cnr_number).toBe(state.primaryCnr);
    expect(mongoProof.timelineCount).toBeGreaterThan(0);
    expect(mongoProof.sourceLedgerCount).toBeGreaterThan(0);
    expect(mongoProof.courtSnapshotLedgerCount).toBeGreaterThan(0);

    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.getByRole('button', { name: /Import CNR/i }).first().click();
    await page.getByPlaceholder(/Enter CNR number/i).fill(state.primaryCnr);
    await page.getByRole('button', { name: /^Preview Import$/i }).click();
    await waitForImportPreview(page);
    await expect(page.locator('body')).toContainText(/already in your matters/i);
    await expect(page.getByRole('button', { name: /Save imported matter/i })).toBeDisabled();
    await screenshotEvidence(page, checkpoint, 'duplicate-cnr.png');

    assertNoConsoleErrors(checkpoint, consoleIssues);
  });
});

async function waitForImportPreview(page: any): Promise<void> {
  await expect(async () => {
    const bodyText = await page.locator('body').innerText({ timeout: 5_000 });
    if (/We are still waiting for court data|Court data still refreshing|Import failed/i.test(bodyText)) {
      throw new Error(bodyText.slice(0, 800));
    }
    expect(bodyText).toMatch(/Latest court record ready|This CNR is already in your matters/i);
  }).toPass({ intervals: [3_000, 5_000, 10_000], timeout: 120_000 });
}

function matterIdFromUrl(url: string): string {
  const match = url.match(/\/matters\/([^/?#]+)/);
  if (!match?.[1]) {
    throw new Error(`Could not extract matter id from URL: ${url}`);
  }
  return decodeURIComponent(match[1]);
}
