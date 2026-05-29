import { expect, test } from '@playwright/test';
import { apiRequest } from '../support/api';
import { accessTokenFromPage } from '../../../framework/browser-auth';
import { readRunState } from '../support/suite-config';
import { assertNoConsoleErrors, attachConsoleCollector, screenshotEvidence, writeEvidence } from '../support/evidence';
import { ensurePrimaryMatter } from '../seeds/matter-seed';
import { readOverviewTrustProof } from '../proofs';
import { recordCheckpointResult } from '../support/report';

test.describe.configure({ mode: 'serial' });
test.use({ storageState: 'tests/confidence/suites/legal-matter/.auth/owner-with-legal-business.json' });

test.describe('CP3 matter overview trust gate', () => {
  test.afterEach(({}, testInfo) => {
    recordCheckpointResult('cp3', testInfo);
  });

  test('renders provider-owned court facts and preparation signals without overriding case status', async ({ page }) => {
    test.setTimeout(150_000);
    const checkpoint = 'cp3';
    const state = readRunState();
    const consoleIssues = attachConsoleCollector(page);

    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    const token = await accessTokenFromPage(page);
    const matter = await ensurePrimaryMatter(token, checkpoint);

    await page.goto(`/my/business/vertical/legal/matters/${matter.matter_id}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: matter.title })).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('body')).toContainText(`CNR ${state.primaryCnr}`);
    await screenshotEvidence(page, checkpoint, 'overview-loaded.png');

    const detailResponse = await apiRequest(`/businesses/me/verticals/legal/matters/${matter.matter_id}`, {
      checkpoint,
      name: 'matter-detail-overview',
      token,
    });
    const sourceSnapshotResponse = await apiRequest(`/businesses/me/verticals/legal/matters/${matter.matter_id}/source-snapshot`, {
      checkpoint,
      name: 'source-snapshot-overview',
      token,
    });
    const detailMatter = detailResponse?.data?.matter || detailResponse?.matter;
    const sourceSnapshot = sourceSnapshotResponse?.data?.source_snapshot || sourceSnapshotResponse?.source_snapshot;
    writeEvidence(checkpoint, 'overview-contract.json', { detailMatter, sourceSnapshot });

    expect(detailMatter?.cnr_number).toBe(state.primaryCnr);
    expect(detailMatter?.status).toBeTruthy();
    expect(detailMatter?.next_date).toBeTruthy();
    expect(detailMatter?.court_stage).toBeTruthy();
    expect(detailMatter?.current_purpose).toBeTruthy();
    expect(detailMatter?.last_hearing_date).toBeTruthy();
    expect(detailMatter?.last_business_text).toBeTruthy();
    expect(detailMatter?.provider_data_modified_at).toBeTruthy();
    expect(detailMatter?.brief_source_status).toBe('clean');
    expect(detailMatter?.pending_brief_source_delta_count).toBe(0);

    await expect(page.locator('body')).toContainText(statusLabelFor(detailMatter));
    await expect(page.locator('body')).toContainText(formatDateForUi(detailMatter.next_date));
    await expect(page.locator('body')).toContainText(detailMatter.court_stage);
    await expect(page.locator('body')).toContainText('Latest court business');
    await expect(page.locator('body')).toContainText(businessAnchor(detailMatter.last_business_text));
    await expect(page.locator('body')).toContainText('Checked today');
    const heroBanner = page.locator('.hero-date-banner');
    await expect(heroBanner).toBeVisible();
    if (isPastDate(detailMatter.next_date) && detailMatter.status === 'active') {
      await expect(heroBanner).toContainText(/Past listed date/i);
      await expect(heroBanner).not.toContainText(/Last hearing/i);
    }

    if (detailMatter.status === 'active' && detailMatter.case_lifecycle?.state === 'active') {
      await expect(page.locator('body')).not.toContainText(/Compromised|Disposed on/i);
    }

    await page.getByText('More case details').click();
    await expect(page.locator('body')).toContainText('Court data updated');
    await screenshotEvidence(page, checkpoint, 'overview-more-case-details.png');

    const statusRef = sourceRef(sourceSnapshot, 'matter:status');
    const nextDateRef = sourceRef(sourceSnapshot, 'matter:next_date');
    expect(statusRef?.excerpt).toBe(detailMatter.status);
    expect(nextDateRef?.excerpt).toBe(detailMatter.next_date);

    const mongoProof = await readOverviewTrustProof(state, checkpoint, detailMatter.matter_id);
    expect(mongoProof.matter?.status).toBe(detailMatter.status);
    expect(mongoProof.matter?.next_date).toBe(detailMatter.next_date);
    expect(mongoProof.matter?.court_stage).toBe(detailMatter.court_stage);
    expect(mongoProof.matter?.current_purpose).toBe(detailMatter.current_purpose);
    expect(mongoProof.matter?.last_business_text).toBe(detailMatter.last_business_text);
    expect(mongoProof.latestTimeline?.business_text).toBe(detailMatter.last_business_text);
    expect(mongoProof.activeSourceLedgerCount).toBeGreaterThan(0);
    expect(mongoProof.activeCourtSnapshotLedgerCount).toBe(1);

    assertNoConsoleErrors(checkpoint, consoleIssues);
  });
});

function sourceRef(sourceSnapshot: any, sourceRefId: string): any {
  return (sourceSnapshot?.source_refs || []).find((entry: any) => entry.source_ref === sourceRefId);
}

function statusLabelFor(matter: any): string {
  if (matter?.case_lifecycle?.state && matter.case_lifecycle.state !== 'active') {
    return titleCase(matter.case_lifecycle.disposition_kind || matter.case_lifecycle.state);
  }
  return titleCase(matter?.status || '');
}

function businessAnchor(value: string): string {
  return value.split(/\s+/).filter(Boolean).slice(0, 5).join(' ');
}

function formatDateForUi(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
    year: 'numeric',
  });
}

function isPastDate(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }
  const target = new Date(`${value}T00:00:00`).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Number.isFinite(target) && target < today;
}

function titleCase(value: string): string {
  return value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
