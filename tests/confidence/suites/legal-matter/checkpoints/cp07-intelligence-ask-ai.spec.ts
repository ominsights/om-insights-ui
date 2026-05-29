import { expect, test, type Page } from '@playwright/test';
import { apiRequest } from '../support/api';
import { accessTokenFromPage } from '../../../framework/browser-auth';
import { readRunState } from '../support/suite-config';
import {
  readParsedDocumentContent,
  uploadMatterTextDocument,
  waitForDocumentProcessed,
} from '../seeds/document-seed';
import { assertNoConsoleErrors, attachConsoleCollector, screenshotEvidence, writeEvidence } from '../support/evidence';
import { ensurePrimaryMatter } from '../seeds/matter-seed';
import {
  readDocumentLinkProof,
  readMatterIntelligenceProof,
  readScopedChatProof,
} from '../proofs';
import { recordCheckpointResult } from '../support/report';

const CACHED_BRIEF_2X_THRESHOLD_MS = 10_000;

test.describe.configure({ mode: 'serial' });
test.use({ storageState: 'tests/confidence/suites/legal-matter/.auth/owner-with-legal-business.json' });

test.describe('CP7 intelligence brief and Ask AI gate', () => {
  test.afterEach(({}, testInfo) => {
    recordCheckpointResult('cp7', testInfo);
  });

  test('refreshes the BS-owned brief and proves matter-scoped Ask AI uses real sources', async ({ page }) => {
    test.setTimeout(420_000);
    const checkpoint = 'cp7';
    const consoleIssues = attachConsoleCollector(page);

    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    const token = await accessTokenFromPage(page);
    const listMatter = await ensurePrimaryMatter(token, checkpoint);

    const baseMatter = await readMatterApi(token, listMatter.matter_id, checkpoint, 'matter-before-intelligence');
    const baseLatest = await waitForCompletedBrief(token, baseMatter.matter_id, checkpoint, 'base-summary');
    expect(baseLatest.brief?.matter_id).toBe(baseMatter.matter_id);
    expect(baseLatest.brief?.current_position || baseLatest.brief?.one_line_takeaway).toBeTruthy();

    const refreshedLatest = await refreshBriefIfSourceDeltasExist(token, baseMatter.matter_id, checkpoint, baseLatest);
    const cachedStartedAt = Date.now();
    const cachedLatest = await getMatterIntelligence(token, baseMatter.matter_id, checkpoint, 'cached-intelligence-latest');
    const cachedDurationMs = Date.now() - cachedStartedAt;
    writeEvidence(checkpoint, 'cached-intelligence.performance.json', { durationMs: cachedDurationMs });
    expect(cachedDurationMs).toBeLessThan(CACHED_BRIEF_2X_THRESHOLD_MS);
    expect(cachedLatest.brief?.summary_id).toBe(refreshedLatest.brief?.summary_id);
    expect(cachedLatest.refresh?.brief_source_status).toBe('clean');
    expect(cachedLatest.refresh?.reviewable_source_delta_count || 0).toBe(0);

    const refreshedMatter = await readMatterApi(token, baseMatter.matter_id, checkpoint, 'matter-after-brief-refresh');
    expect(refreshedMatter.brief_source_status).toBe('clean');
    expect(refreshedMatter.pending_brief_source_delta_count || 0).toBe(0);
    const intelligenceProof = await readMatterIntelligenceProof(
      readRunState(),
      checkpoint,
      baseMatter.matter_id,
      'after-brief-refresh'
    );
    expect(intelligenceProof.latestSummary?.status).toBe('completed');
    expectSourceManifestCoversLedger(intelligenceProof.latestSummary, intelligenceProof.activeSourceLedger);
    expectDisplaySourcesCoverLedger(cachedLatest.brief, intelligenceProof.activeSourceLedger);

    const uploaded = await uploadMatterTextDocument(token, refreshedMatter, checkpoint);
    await waitForDocumentProcessed(token, uploaded.documentId, checkpoint, { timeoutMs: 150_000 });
    const parsedContent = await readParsedDocumentContent(token, uploaded.documentId, checkpoint);
    expect(parsedContent).toContain('IA 12/2025');
    expect(parsedContent).toContain('fresh summons fees');

    const beforeDocumentDeltaCount = refreshedMatter.pending_brief_source_delta_count || 0;
    const matterWithDocument = await linkDocumentToMatter(token, refreshedMatter, uploaded.documentId, checkpoint);
    expect(matterWithDocument.linked_document_ids).toContain(uploaded.documentId);
    expect(matterWithDocument.brief_source_status).toBe('refresh_available');
    expect(matterWithDocument.pending_brief_source_delta_count || 0).toBeGreaterThan(beforeDocumentDeltaCount);
    const documentProof = await readDocumentLinkProof(
      readRunState(),
      checkpoint,
      matterWithDocument.matter_id,
      uploaded.documentId,
      'after-cp7-document-link'
    );
    expect(documentProof.activeUploadedDocumentEntries).toHaveLength(1);

    await page.goto(`/my/business/vertical/legal/matters/${matterWithDocument.matter_id}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: matterWithDocument.title })).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('body')).toContainText('Matter Intelligence Brief', { timeout: 45_000 });
    await expect(page.locator('body')).toContainText(/Current status|Checked material/i);
    await screenshotEvidence(page, checkpoint, 'intelligence-brief-ui.png');

    const scopedUiResult = await askAboutMatterInUi(page, matterWithDocument, checkpoint);
    expect(scopedUiResult.request.record_scope).toEqual({
      domain: 'legal',
      kind: 'matter',
      id: matterWithDocument.matter_id,
    });
    expect(scopedUiResult.response.ok).toBe(true);
    const uiRecordScope = scopedUiResult.response.payload?.data?.structured_data?.record_scope;
    expect(uiRecordScope?.source_types).toEqual(expect.arrayContaining(['record_details', 'record_events']));
    expect(uiRecordScope?.source_types).toContain('record_documents');
    expectCourtPartyAnswer(scopedUiResult.response.payload?.data?.response, matterWithDocument);
    await expect(page.locator('body')).toContainText(/Answered from .*matter details/i, { timeout: 45_000 });
    await screenshotEvidence(page, checkpoint, 'ask-ai-matter-scope-ui.png');

    const documentAnswer = await askMatterDocumentQuestion(token, matterWithDocument.matter_id, checkpoint);
    const documentText = String(documentAnswer?.data?.response || '');
    expect(normalizedText(documentText)).toContain('ia 12 2025');
    expect(normalizedText(documentText)).toMatch(/fresh summons fees|r2 notice|source backed/);
    expect(documentAnswer?.data?.structured_data?.record_scope?.source_types).toEqual(
      expect.arrayContaining(['record_details', 'record_events', 'record_documents'])
    );

    const chatProof = await readScopedChatProof(
      readRunState(),
      checkpoint,
      scopedRecordChatSessionId(matterWithDocument.matter_id),
      'after-ask-ai'
    );
    expect(chatProof.session?.session_id).toBe(scopedRecordChatSessionId(matterWithDocument.matter_id));
    expect(chatProof.session?.message_count || chatProof.session?.messages?.length || 0).toBeGreaterThanOrEqual(2);

    assertNoConsoleErrors(checkpoint, consoleIssues);
  });
});

async function refreshBriefIfSourceDeltasExist(
  token: string,
  matterId: string,
  checkpoint: string,
  latest: any
): Promise<any> {
  if (!latest?.refresh?.can_refresh) {
    return latest;
  }

  const refresh = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}/intelligence-brief/refresh`, {
    body: {},
    checkpoint,
    method: 'POST',
    name: 'intelligence-brief-refresh',
    token,
  });
  const refreshData = refresh?.data || refresh;
  writeEvidence(checkpoint, 'intelligence-refresh-status.json', refreshData);
  if (refreshData.refresh_mode === 'no_new_sources') {
    return getMatterIntelligence(token, matterId, checkpoint, 'intelligence-after-no-new-sources-refresh');
  }
  return waitForCompletedBrief(token, matterId, checkpoint, 'refreshed-summary', latest.brief?.summary_id);
}

async function waitForCompletedBrief(
  token: string,
  matterId: string,
  checkpoint: string,
  label: string,
  previousSummaryId?: string,
): Promise<any> {
  const startedAt = Date.now();
  let latest: any = null;
  while (Date.now() - startedAt < 180_000) {
    latest = await getMatterIntelligence(token, matterId, checkpoint, `${label}-poll`);
    if (latest?.status?.run_status === 'failed') {
      throw new Error(`Matter intelligence failed: ${latest.status.failure_reason || 'unknown failure'}`);
    }
    if (latest?.brief && latest?.status?.run_status === 'completed') {
      if (!previousSummaryId || latest.brief.summary_id !== previousSummaryId || latest.refresh?.refresh_mode === 'no_new_sources') {
        return latest;
      }
    }
    await delay(5_000);
  }
  throw new Error(`Matter intelligence did not complete within 180s. Last status: ${JSON.stringify(latest?.status || {})}`);
}

async function getMatterIntelligence(token: string, matterId: string, checkpoint: string, name: string): Promise<any> {
  const response = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}/intelligence-brief/latest`, {
    checkpoint,
    name,
    token,
  });
  return response?.data || response;
}

async function readMatterApi(token: string, matterId: string, checkpoint: string, name: string): Promise<any> {
  const response = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}`, {
    checkpoint,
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
    name: 'matter-link-cp7-document',
    token,
  });
  return response?.data?.matter || response?.matter;
}

async function askAboutMatterInUi(
  page: Page,
  matter: any,
  checkpoint: string
): Promise<{ request: any; response: { ok: boolean; payload: any; status: number; url: string } }> {
  const query = 'Who are the petitioner and respondent in the court record for this matter? Answer using only matter details.';
  const requestPromise = page.waitForRequest(
    (request) => request.method() === 'POST' && request.url().includes('/v1/query'),
    { timeout: 30_000 }
  );
  const responsePromise = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().includes('/v1/query'),
    { timeout: 120_000 }
  );

  await page.getByRole('button', { name: /^Ask about this matter$/i }).click();
  await page.waitForURL(/\/my\/chat\?/, { timeout: 45_000 });
  await expect(page.locator('body')).toContainText(matter.title, { timeout: 45_000 });
  const input = page.locator('textarea').last();
  await input.fill(query);
  await page.getByRole('button', { name: /^Send message$/i }).click();

  const request = await requestPromise;
  const response = await responsePromise;
  const requestBody = parseJson(request.postData() || '{}');
  const payload = await response.json();
  writeEvidence(checkpoint, 'ask-ai-ui-query.api-trace.json', {
    method: request.method(),
    request: requestBody,
    response: payload,
    status: response.status(),
    url: response.url(),
  });
  await expect(page.locator('body')).toContainText(/CHENNUPATI|NANNAPANENI|Petitioner|Respondent/i, { timeout: 90_000 });
  return {
    request: requestBody,
    response: {
      ok: response.ok(),
      payload,
      status: response.status(),
      url: response.url(),
    },
  };
}

async function askMatterDocumentQuestion(token: string, matterId: string, checkpoint: string): Promise<any> {
  const response = await apiRequest('/query', {
    body: {
      active_tools: ['document_search'],
      query: 'From the linked matter document, what does it say about IA 12/2025, R2 notice, and fresh summons fees? Use only source-backed content.',
      record_scope: { domain: 'legal', kind: 'matter', id: matterId },
      response_mode: 'summary',
      session_id: scopedRecordChatSessionId(matterId),
    },
    checkpoint,
    method: 'POST',
    name: 'ask-ai-linked-document-query',
    token,
  });
  return response;
}

function expectSourceManifestCoversLedger(summary: any, activeLedger: any[]): void {
  const manifest = summary?.source_manifest || {};
  const activeCourt = activeLedger.find((entry) => entry.source_type === 'court_snapshot');
  if (activeCourt) {
    expect(manifest.court_snapshot?.source_hash).toBe(activeCourt.source_hash);
  }
  const activeNote = activeLedger.find((entry) => entry.source_type === 'lawyer_note');
  if (activeNote) {
    expect(manifest.notes || []).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source_hash: activeNote.source_hash,
          source_id: activeNote.source_id,
        }),
      ])
    );
  }
}

function expectDisplaySourcesCoverLedger(brief: any, activeLedger: any[]): void {
  const displaySourceIds = new Set((brief?.sources_checked || []).map((source: any) => source.source_id).filter(Boolean));
  const activeNote = activeLedger.find((entry) => entry.source_type === 'lawyer_note');
  if (activeNote) {
    expect(displaySourceIds).toContain(activeNote.source_id);
  }
  expect(brief?.source_count || 0).toBeGreaterThan(0);
}

function expectCourtPartyAnswer(value: unknown, matter: any): void {
  const text = [
    String(matter.petitioners?.[0] || matter.client_name || ''),
    String(matter.respondents?.[0] || matter.opponent_name || ''),
  ].filter(Boolean);
  const answer = normalizedText(String(value || ''));
  for (const name of text) {
    expect(answer).toContain(normalizedText(name));
  }
}

function scopedRecordChatSessionId(matterId: string): string {
  return `record_chat_legal_matter_${matterId.replace(/[^\p{L}\p{N}_-]/gu, '_').slice(0, 120)}`;
}

function normalizedText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
