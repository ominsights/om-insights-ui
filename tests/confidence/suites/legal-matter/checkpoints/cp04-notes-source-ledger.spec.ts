import { expect, type Page, test } from '@playwright/test';
import { apiRequest } from '../support/api';
import { accessTokenFromPage } from '../../../framework/browser-auth';
import { readRunState } from '../support/suite-config';
import { assertNoConsoleErrors, attachConsoleCollector, screenshotEvidence, writeEvidence } from '../support/evidence';
import { ensurePrimaryMatter } from '../seeds/matter-seed';
import { readMatterNoteLedgerProof } from '../proofs';
import { recordCheckpointResult } from '../support/report';

test.describe.configure({ mode: 'serial' });
test.use({ storageState: 'tests/confidence/suites/legal-matter/.auth/owner-with-legal-business.json' });

test.describe('CP4 matter notes and source ledger gate', () => {
  test.afterEach(({}, testInfo) => {
    recordCheckpointResult('cp4', testInfo);
  });

  test('persists lawyer notes through UI and keeps source ledger hashes truthful', async ({ page }) => {
    test.setTimeout(180_000);
    const checkpoint = 'cp4';
    const state = readRunState();
    const consoleIssues = attachConsoleCollector(page);

    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    const token = await accessTokenFromPage(page);
    const matter = await ensurePrimaryMatter(token, checkpoint);

    await page.goto(`/my/business/vertical/legal/matters/${matter.matter_id}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: matter.title })).toBeVisible({ timeout: 45_000 });
    const initialProof = await readMatterNoteLedgerProof(state, checkpoint, matter.matter_id, 'initial');
    writeEvidence(checkpoint, 'initial-note-state.json', {
      hasExistingNoteLedger: Boolean(initialProof.activeNoteEntry),
      notes: initialProof.matter?.notes,
      pendingBriefSourceDeltaCount: initialProof.matter?.pending_brief_source_delta_count,
      briefSourceStatus: initialProof.matter?.brief_source_status,
    });

    const firstNote = [
      `LMC ${state.runId}: client confirms R2 service proof is the next hearing risk.`,
      'Verify IA 12/2025 counter before the CALL WITH IAS listing.',
    ].join('\n');
    await saveMatterNotes(page, firstNote);
    await expect(page.locator('body')).toContainText('client confirms R2 service proof');
    await screenshotEvidence(page, checkpoint, 'notes-created.png');

    const firstApiMatter = await readMatterApi(token, matter.matter_id, checkpoint, 'matter-after-note-create');
    const firstProof = await readMatterNoteLedgerProof(state, checkpoint, matter.matter_id, 'after-create');
    expect(firstApiMatter.notes).toBe(firstNote);
    expect(firstProof.matter?.notes).toBe(firstNote);
    expect(firstProof.activeNoteEntry?.source_type).toBe('lawyer_note');
    expect(firstProof.activeNoteEntry?.source_id).toBe(`matter:${matter.matter_id}:notes`);
    expect(firstProof.activeNoteEntry?.source_hash).toBeTruthy();
    expect(firstProof.activeNoteEntry?.deleted_at).toBeFalsy();
    expect(firstProof.activeNoteEntry?.metadata?.text_excerpt).toContain('R2 service proof');
    expectSummaryDeltaState(firstProof.matter, 'after note create');

    await saveMatterNotes(page, `${firstNote}   \n`);
    const whitespaceApiMatter = await readMatterApi(token, matter.matter_id, checkpoint, 'matter-after-whitespace-note-save');
    const whitespaceProof = await readMatterNoteLedgerProof(state, checkpoint, matter.matter_id, 'after-whitespace-save');
    expect(whitespaceApiMatter.notes).toBe(firstNote);
    expect(whitespaceProof.activeNoteEntry?.source_hash).toBe(firstProof.activeNoteEntry.source_hash);
    expect(whitespaceProof.matter?.pending_brief_source_delta_count).toBe(
      firstProof.matter?.pending_brief_source_delta_count
    );
    expect(whitespaceProof.matter?.brief_source_status).toBe(firstProof.matter?.brief_source_status);

    const secondNote = `${firstNote}\nAsk clerk to confirm whether fresh summons fees are already paid.`;
    await saveMatterNotes(page, secondNote);
    const secondApiMatter = await readMatterApi(token, matter.matter_id, checkpoint, 'matter-after-note-edit');
    const secondProof = await readMatterNoteLedgerProof(state, checkpoint, matter.matter_id, 'after-edit');
    expect(secondApiMatter.notes).toBe(secondNote);
    expect(secondProof.activeNoteEntry?.source_hash).not.toBe(firstProof.activeNoteEntry.source_hash);
    expect(secondProof.activeNoteEntry?.metadata?.text_excerpt).toContain('fresh summons fees');
    expectSummaryDeltaState(secondProof.matter, 'after note edit');

    await saveMatterNotes(page, '');
    const clearedApiMatter = await readMatterApi(token, matter.matter_id, checkpoint, 'matter-after-note-clear');
    const clearedProof = await readMatterNoteLedgerProof(state, checkpoint, matter.matter_id, 'after-clear');
    expect(clearedApiMatter.notes || '').toBe('');
    expect(clearedProof.activeNoteEntry).toBeNull();
    expect(clearedProof.latestNoteEntry?.deleted_at).toBeTruthy();
    expectSummaryDeltaState(clearedProof.matter, 'after note clear');

    const finalNote = `${secondNote}\nFinal QA note retained so Ask AI/source-ledger checkpoints can use a real lawyer note.`;
    await saveMatterNotes(page, finalNote);
    const finalApiMatter = await readMatterApi(token, matter.matter_id, checkpoint, 'matter-after-final-note');
    const finalProof = await readMatterNoteLedgerProof(state, checkpoint, matter.matter_id, 'after-final-note');
    expect(finalApiMatter.notes).toBe(finalNote);
    expect(finalProof.activeNoteEntry?.deleted_at).toBeFalsy();
    expect(finalProof.activeNoteEntry?.source_hash).toBeTruthy();
    expect(finalProof.activeNoteEntry?.source_hash).not.toBe(secondProof.activeNoteEntry.source_hash);
    expect(finalProof.activeNoteEntry?.metadata?.text_excerpt).toContain('Final QA note retained');
    await expect(page.locator('body')).toContainText('Final QA note retained');
    await screenshotEvidence(page, checkpoint, 'notes-final-state.png');

    assertNoConsoleErrors(checkpoint, consoleIssues);
  });
});

async function saveMatterNotes(page: Page, notes: string): Promise<void> {
  await page.getByRole('button', { name: /Matter actions/i }).click();
  await page.getByRole('button', { name: /Edit details/i }).click();
  const notesField = page.getByLabel('Notes');
  await expect(notesField).toBeVisible({ timeout: 15_000 });
  await notesField.fill(notes);
  await page.getByRole('button', { name: /^Save changes$/i }).click();
  await expect(notesField).toBeHidden({ timeout: 45_000 });
}

async function readMatterApi(token: string, matterId: string, checkpoint: string, name: string): Promise<any> {
  const response = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}`, {
    checkpoint,
    name,
    token,
  });
  return response?.data?.matter || response?.matter;
}

function expectSummaryDeltaState(matter: any, label: string): void {
  if (matter?.brief_source_status === 'refresh_available' || matter?.brief_source_status === 'refresh_required') {
    expect(matter?.pending_brief_source_delta_count, label).toBeGreaterThan(0);
    return;
  }
  expect(matter?.brief_source_status, label).toBe('clean');
  expect(matter?.pending_brief_source_delta_count, label).toBe(0);
}
