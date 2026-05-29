import { expect, test, type Page } from '@playwright/test';
import { apiRequest } from '../support/api';
import { accessTokenFromPage } from '../../../framework/browser-auth';
import { readRunState } from '../support/suite-config';
import { assertNoConsoleErrors, attachConsoleCollector, screenshotEvidence, writeEvidence } from '../support/evidence';
import { ensurePrimaryMatter } from '../seeds/matter-seed';
import { readCourtSyncProof, readMatterNoteLedgerProof } from '../proofs';
import { recordCheckpointResult } from '../support/report';

const COURT_SYNC_2X_THRESHOLD_MS = 30_000;

test.describe.configure({ mode: 'serial' });
test.use({ storageState: 'tests/confidence/suites/legal-matter/.auth/owner-with-legal-business.json' });

test.describe('CP6 court sync trust gate', () => {
  test.afterEach(({}, testInfo) => {
    recordCheckpointResult('cp6', testInfo);
  });

  test('syncs eCourts from the UI without corrupting lawyer-owned fields or inventing repeat signals', async ({ page }) => {
    test.setTimeout(420_000);
    const checkpoint = 'cp6';
    const state = readRunState();
    const consoleIssues = attachConsoleCollector(page);

    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    const token = await accessTokenFromPage(page);
    const listMatter = await ensurePrimaryMatter(token, checkpoint);

    const lawyerOwned = {
      client_name: `LMC preserved client ${state.runId.slice(-6)}`,
      notes: `CP6 sync preservation note ${state.runId}\nCourt sync must never overwrite this lawyer-owned note.`,
      opponent_name: `LMC preserved opponent ${state.runId.slice(-6)}`,
      tags: ['lmc-sync', 'preserve'],
    };
    const beforeMatter = await updateMatterApi(token, listMatter.matter_id, lawyerOwned, checkpoint, 'matter-before-sync-preserved-fields');
    expect(beforeMatter.status).toBe(listMatter.status);
    expect(beforeMatter.last_business_text).toBeTruthy();
    expect(beforeMatter.court_stage || beforeMatter.current_purpose).toBeTruthy();

    const noteProof = await readMatterNoteLedgerProof(state, checkpoint, beforeMatter.matter_id, 'before-court-sync');
    expect(noteProof.activeNoteEntry?.source_type).toBe('lawyer_note');
    expect(noteProof.activeNoteEntry?.deleted_at).toBeFalsy();

    const beforeProof = await readCourtSyncProof(state, checkpoint, beforeMatter.matter_id, 'before-court-sync');
    expect(beforeProof.activeCourtSnapshotEntries).toHaveLength(1);
    const beforeCourtSource = beforeProof.activeCourtSnapshotEntries[0];
    const beforeSignalCount = beforeProof.changeSignals.length;

    await page.goto(`/my/business/vertical/legal/matters/${beforeMatter.matter_id}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: beforeMatter.title })).toBeVisible({ timeout: 45_000 });

    const uiStartedAt = Date.now();
    const responsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes(`/businesses/me/verticals/legal/matters/${beforeMatter.matter_id}/check-updates`),
      { timeout: 75_000 }
    );
    await page.getByRole('button', { name: /^Sync eCourts$/i }).click();
    const uiResponse = await responsePromise;
    const uiDurationMs = Date.now() - uiStartedAt;
    const uiPayload = await uiResponse.json();
    writeEvidence(checkpoint, 'ui-court-sync.api-trace.json', {
      durationMs: uiDurationMs,
      response: uiPayload,
      status: uiResponse.status(),
      url: uiResponse.url(),
    });
    expect(uiResponse.ok()).toBe(true);
    expect(uiDurationMs).toBeLessThan(COURT_SYNC_2X_THRESHOLD_MS);

    const uiResult = uiPayload?.data || uiPayload;
    if (uiResult.status === 'provider_unavailable') {
      await expect(page.locator('body')).toContainText(/Court check unavailable|Court data provider|Provider data|Checked/i);
      await screenshotEvidence(page, checkpoint, 'after-ui-court-sync-provider-unavailable.png');
      await assertProviderUnavailableDidNotCorruptMatter({
        beforeMatter,
        beforeSignalCount,
        checkpoint,
        lawyerOwned,
        state,
        token,
        uiResult,
      });
      if (state.requireLiveProvider) {
        throw new Error('Live court provider sync was required for this run, but the provider returned unavailable.');
      }
      assertNoConsoleErrors(checkpoint, consoleIssues);
      return;
    }
    expect(['changes_found', 'no_changes']).toContain(uiResult.status);
    await expect(page.locator('body')).toContainText(/Court sync|Court data updated|Provider data|Checked/i);
    await screenshotEvidence(page, checkpoint, 'after-ui-court-sync.png');

    const afterUiMatter = await readMatterApi(token, beforeMatter.matter_id, checkpoint, 'matter-after-ui-sync');
    expectLawyerOwnedFieldsPreserved(afterUiMatter, lawyerOwned);
    expect(afterUiMatter.status).toBe(uiResult.matter.status);
    expect(afterUiMatter.status).toBe(beforeMatter.status);
    expect(afterUiMatter.last_business_text).toBe(uiResult.matter.last_business_text);
    expect(afterUiMatter.court_stage || afterUiMatter.current_purpose).toBeTruthy();
    expect(new Date(afterUiMatter.last_synced_at).getTime()).toBeGreaterThanOrEqual(
      new Date(beforeMatter.last_synced_at).getTime()
    );

    const afterUiProof = await readCourtSyncProof(state, checkpoint, beforeMatter.matter_id, 'after-ui-court-sync');
    expect(afterUiProof.activeCourtSnapshotEntries).toHaveLength(1);
    expect(afterUiProof.activeCourtSnapshotEntries[0].source_id).toBe(afterUiMatter.last_refresh_snapshot_id);
    if (afterUiProof.activeCourtSnapshotEntries[0].source_id !== beforeCourtSource.source_id) {
      expect(afterUiProof.deletedCourtSnapshotEntries.map((entry) => entry.source_id)).toContain(beforeCourtSource.source_id);
    }
    expect(afterUiProof.matter?.client_name).toBe(lawyerOwned.client_name);
    expect(afterUiProof.matter?.opponent_name).toBe(lawyerOwned.opponent_name);
    expect(afterUiProof.matter?.notes).toBe(lawyerOwned.notes);
    expect(afterUiProof.matter?.tags).toEqual(lawyerOwned.tags);
    if (!uiResult.changed) {
      expect(afterUiProof.changeSignals).toHaveLength(beforeSignalCount);
      expect(afterUiMatter.pending_brief_source_delta_count || 0).toBe(
        beforeMatter.pending_brief_source_delta_count || 0
      );
      expect(afterUiMatter.brief_source_status).toBe(beforeMatter.brief_source_status);
    }

    const apiStartedAt = Date.now();
    const apiResultResponse = await apiRequest(`/businesses/me/verticals/legal/matters/${beforeMatter.matter_id}/check-updates`, {
      body: {},
      checkpoint,
      method: 'POST',
      name: 'api-court-sync-idempotency',
      token,
    });
    const apiDurationMs = Date.now() - apiStartedAt;
    writeEvidence(checkpoint, 'api-court-sync-idempotency.performance.json', { durationMs: apiDurationMs });
    expect(apiDurationMs).toBeLessThan(COURT_SYNC_2X_THRESHOLD_MS);

    const apiResult = apiResultResponse?.data || apiResultResponse;
    expect(apiResult.status).toBe('no_changes');
    expect(apiResult.changed).toBe(false);
    expect(apiResult.created_change_signal_count || 0).toBe(0);
    expect(apiResult.created_timeline_count || 0).toBe(0);

    const afterApiMatter = await readMatterApi(token, beforeMatter.matter_id, checkpoint, 'matter-after-api-idempotency-sync');
    expectLawyerOwnedFieldsPreserved(afterApiMatter, lawyerOwned);
    const afterApiProof = await readCourtSyncProof(state, checkpoint, beforeMatter.matter_id, 'after-api-idempotency-sync');
    expect(afterApiProof.activeCourtSnapshotEntries).toHaveLength(1);
    expect(afterApiProof.activeCourtSnapshotEntries[0].source_hash).toBe(afterUiProof.activeCourtSnapshotEntries[0].source_hash);
    expect(afterApiProof.changeSignals).toHaveLength(afterUiProof.changeSignals.length);
    expect(afterApiMatter.pending_brief_source_delta_count || 0).toBe(
      afterUiMatter.pending_brief_source_delta_count || 0
    );
    expect(afterApiMatter.brief_source_status).toBe(afterUiMatter.brief_source_status);

    assertNoConsoleErrors(checkpoint, consoleIssues);
  });
});

async function updateMatterApi(
  token: string,
  matterId: string,
  payload: Record<string, unknown>,
  checkpoint: string,
  name: string
): Promise<any> {
  const response = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}`, {
    body: payload,
    checkpoint,
    method: 'PATCH',
    name,
    token,
  });
  return response?.data?.matter || response?.matter;
}

async function readMatterApi(token: string, matterId: string, checkpoint: string, name: string): Promise<any> {
  const response = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}`, {
    checkpoint,
    name,
    token,
  });
  return response?.data?.matter || response?.matter;
}

function expectLawyerOwnedFieldsPreserved(matter: any, expected: Record<string, any>): void {
  expect(matter.client_name).toBe(expected.client_name);
  expect(matter.opponent_name).toBe(expected.opponent_name);
  expect(matter.notes).toBe(expected.notes);
  expect(matter.tags).toEqual(expected.tags);
}

async function assertProviderUnavailableDidNotCorruptMatter({
  beforeMatter,
  beforeSignalCount,
  checkpoint,
  lawyerOwned,
  state,
  token,
  uiResult,
}: {
  beforeMatter: any;
  beforeSignalCount: number;
  checkpoint: string;
  lawyerOwned: Record<string, any>;
  state: ReturnType<typeof readRunState>;
  token: string;
  uiResult: any;
}): Promise<void> {
  expect(uiResult.changed).toBe(false);
  expect(uiResult.created_change_signal_count || 0).toBe(0);
  expect(uiResult.created_timeline_count || 0).toBe(0);
  expect(uiResult.warnings || []).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        code: expect.stringMatching(/^LEGAL_PROVIDER_/),
      }),
    ])
  );

  const afterMatter = await readMatterApi(token, beforeMatter.matter_id, checkpoint, 'matter-after-provider-unavailable-sync');
  expectLawyerOwnedFieldsPreserved(afterMatter, lawyerOwned);
  expect(afterMatter.status).toBe(beforeMatter.status);
  expect(afterMatter.sync_status).toBe('provider_unavailable');
  expect(afterMatter.last_business_text).toBe(beforeMatter.last_business_text);

  const proof = await readCourtSyncProof(state, checkpoint, beforeMatter.matter_id, 'after-provider-unavailable-sync');
  expect(proof.activeCourtSnapshotEntries).toHaveLength(1);
  expect(proof.changeSignals).toHaveLength(beforeSignalCount);
  writeEvidence(checkpoint, 'provider-unavailable-sync-contract.json', {
    message: uiResult.message,
    requireLiveProvider: state.requireLiveProvider,
    status: uiResult.status,
    warningCodes: (uiResult.warnings || []).map((warning: any) => warning.code),
  });
}
