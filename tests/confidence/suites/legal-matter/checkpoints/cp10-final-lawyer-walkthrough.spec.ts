import { expect, test } from '@playwright/test';
import { apiRequest } from '../support/api';
import { accessTokenFromPage } from '../../../framework/browser-auth';
import { readRunState } from '../support/suite-config';
import { uploadMatterTextDocument, waitForDocumentProcessed } from '../seeds/document-seed';
import { assertNoConsoleErrors, attachConsoleCollector, screenshotEvidence, writeEvidence } from '../support/evidence';
import { ensurePrimaryMatter } from '../seeds/matter-seed';
import { withDb } from '../../../framework/mongo-client';
import { recordCheckpointResult } from '../support/report';

const MATTER_DETAIL_2X_THRESHOLD_MS = 6_000;

test.describe.configure({ mode: 'serial' });
test.use({ storageState: 'tests/confidence/suites/legal-matter/.auth/owner-with-legal-business.json' });

test.describe('CP10 final lawyer walkthrough gate', () => {
  test.afterEach(({}, testInfo) => {
    recordCheckpointResult('cp10', testInfo);
  });

  test('walks the final matter detail as a lawyer and proves the trust ledger still tells the same story', async ({ page }) => {
    test.setTimeout(420_000);
    const checkpoint = 'cp10';
    const consoleIssues = attachConsoleCollector(page);

    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    const token = await accessTokenFromPage(page);
    const listMatter = await ensurePrimaryMatter(token, checkpoint);

    const baseIntelligence = await waitForCompletedBrief(token, listMatter.matter_id, checkpoint, 'final-base-summary');
    expect(baseIntelligence.brief?.matter_id).toBe(listMatter.matter_id);

    let matter = await readMatterApi(token, listMatter.matter_id, checkpoint, 'final-matter-detail');
    matter = await ensureFinalWalkthroughSources(token, matter, checkpoint);
    const timeline = await readTimelineApi(token, listMatter.matter_id, checkpoint);
    const intelligence = await readIntelligenceApi(token, listMatter.matter_id, checkpoint);
    const proof = await readFinalMatterProof(checkpoint, listMatter.matter_id);

    expect(matter.cnr_number).toBe(readRunState().primaryCnr);
    expect(matter.status).toBeTruthy();
    expect(matter.court_stage || matter.current_purpose || matter.last_business_text).toBeTruthy();
    expect(timeline.length).toBeGreaterThan(25);
    expect(proof.activeSourceTypes).toEqual(expect.arrayContaining(['court_snapshot', 'lawyer_note', 'uploaded_document']));
    expect(proof.activeSourceLedger.length).toBeGreaterThanOrEqual(3);
    expect(proof.latestCompletedSummary?.status).toBe('completed');
    expect(proof.timelineCount).toBe(timeline.length);

    if ((matter.pending_brief_source_delta_count || 0) > 0) {
      expect(['refresh_available', 'refresh_required']).toContain(matter.brief_source_status);
      expect(intelligence.refresh?.can_refresh).toBe(true);
      expect(intelligence.refresh?.reviewable_source_delta_count || 0).toBeGreaterThan(0);
    } else {
      expect(matter.brief_source_status).toBe('clean');
      expect(intelligence.refresh?.reviewable_source_delta_count || 0).toBe(0);
    }

    const startedAt = Date.now();
    await page.goto(`/my/business/vertical/legal/matters/${matter.matter_id}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: matter.title })).toBeVisible({ timeout: 45_000 });
    const detailLoadMs = Date.now() - startedAt;
    writeEvidence(checkpoint, 'matter-detail.performance.json', { durationMs: detailLoadMs });
    expect(detailLoadMs).toBeLessThan(MATTER_DETAIL_2X_THRESHOLD_MS);
    await page.waitForLoadState('networkidle').catch(() => undefined);

    const body = page.locator('body');
    await expect(body).toContainText(matter.cnr_number);
    await expect(body).toContainText(/Case status|Current stage|Latest court business/i);
    await expect(body).toContainText(/Matter Intelligence Brief/i);
    await expect(body).toContainText(/Project documents/i);
    await expect(page.getByRole('button', { name: /^Ask about this matter$/i })).toBeVisible();

    await page.getByRole('tab', { name: /^Timeline/i }).click();
    await expect(body).toContainText(/Timeline/i);
    await expect(body).toContainText(/Business/i);
    await screenshotEvidence(page, checkpoint, 'final-lawyer-walkthrough.png');
    assertNoConsoleErrors(checkpoint, consoleIssues);
  });
});

async function readMatterApi(token: string, matterId: string, checkpoint: string, name: string): Promise<any> {
  const response = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}`, {
    checkpoint,
    name,
    token,
  });
  return response?.data?.matter || response?.matter;
}

async function readTimelineApi(token: string, matterId: string, checkpoint: string): Promise<any[]> {
  const response = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}/timeline`, {
    checkpoint,
    name: 'final-matter-timeline',
    token,
  });
  return response?.data?.timeline_events || response?.data?.timeline || response?.timeline_events || response?.timeline || [];
}

async function readIntelligenceApi(token: string, matterId: string, checkpoint: string): Promise<any> {
  const response = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}/intelligence-brief/latest`, {
    checkpoint,
    name: 'final-matter-intelligence',
    token,
  });
  return response?.data || response;
}

async function waitForCompletedBrief(
  token: string,
  matterId: string,
  checkpoint: string,
  label: string,
): Promise<any> {
  const startedAt = Date.now();
  let latest: any = null;
  while (Date.now() - startedAt < 240_000) {
    latest = await readIntelligenceApi(token, matterId, checkpoint, `${label}-poll`);
    if (!latest?.brief && latest?.status?.run_status === 'failed') {
      throw new Error(`Matter intelligence failed: ${latest.status.failure_reason || 'unknown failure'}`);
    }
    if (latest?.brief && latest?.status?.run_status === 'completed') {
      return latest;
    }
    await delay(5_000);
  }
  throw new Error(`Matter intelligence did not complete within 240s. Last status: ${JSON.stringify(latest?.status || {})}`);
}

async function readFinalMatterProof(checkpoint: string, matterId: string): Promise<any> {
  const state = readRunState();
  return withDb(state, async (db) => {
    const activeSourceLedger = await db.collection('vertical_legal_matter_source_ledger')
      .find({ business_id: state.businessId, matter_id: matterId, deleted_at: null })
      .sort({ source_type: 1, updated_at: -1 })
      .toArray();
    const latestRun = await db.collection('vertical_legal_matter_ai_summaries')
      .find({ business_id: state.businessId, matter_id: matterId })
      .sort({ updated_at: -1, created_at: -1 })
      .limit(1)
      .next();
    const latestCompletedSummary = await db.collection('vertical_legal_matter_ai_summaries')
      .find({ business_id: state.businessId, matter_id: matterId, status: 'completed' })
      .sort({ completed_at: -1, updated_at: -1 })
      .limit(1)
      .next();
    const timelineCount = await db.collection('vertical_legal_matter_timeline')
      .countDocuments({ business_id: state.businessId, matter_id: matterId });
    const proof = {
      activeSourceLedger,
      activeSourceTypes: Array.from(new Set(activeSourceLedger.map((entry: any) => entry.source_type))).sort(),
      latestRun,
      latestCompletedSummary,
      timelineCount,
    };
    writeEvidence(checkpoint, 'final-matter-proof.mongo.json', proof);
    return proof;
  });
}

async function ensureFinalWalkthroughSources(token: string, matter: any, checkpoint: string): Promise<any> {
  let nextMatter = matter;
  let proof = await readFinalMatterProof(checkpoint, matter.matter_id);
  if (!proof.activeSourceTypes.includes('lawyer_note')) {
    nextMatter = await updateMatterApi(token, matter.matter_id, {
      notes: [matter.notes, `CP10 final lawyer walkthrough note for ${readRunState().primaryCnr}.`]
        .filter(Boolean)
        .join('\n\n'),
    }, checkpoint, 'final-matter-note-bootstrap');
  }

  proof = await readFinalMatterProof(checkpoint, matter.matter_id);
  if (!proof.activeSourceTypes.includes('uploaded_document')) {
    const uploaded = await uploadMatterTextDocument(token, nextMatter, checkpoint);
    await waitForDocumentProcessed(token, uploaded.documentId, checkpoint, { timeoutMs: 150_000 });
    nextMatter = await linkDocumentToMatter(token, nextMatter, uploaded.documentId, checkpoint);
  }
  return readMatterApi(token, matter.matter_id, checkpoint, 'final-matter-detail-after-source-bootstrap');
}

async function updateMatterApi(
  token: string,
  matterId: string,
  payload: Record<string, unknown>,
  checkpoint: string,
  name: string,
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

async function linkDocumentToMatter(token: string, matter: any, documentId: string, checkpoint: string): Promise<any> {
  const existingLinks = (matter.linked_document_links || []).filter((link: any) => link.document_id !== documentId);
  const linkedDocuments = [...existingLinks, { document_id: documentId, role: 'note' }];
  const response = await apiRequest(`/businesses/me/verticals/legal/matters/${matter.matter_id}/documents/link`, {
    body: {
      linked_document_ids: linkedDocuments.map((link: any) => link.document_id),
      linked_documents: linkedDocuments,
    },
    checkpoint,
    method: 'POST',
    name: 'final-matter-document-bootstrap',
    token,
  });
  return response?.data?.matter || response?.matter;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
