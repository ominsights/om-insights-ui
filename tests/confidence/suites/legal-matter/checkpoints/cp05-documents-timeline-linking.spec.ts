import { expect, test, type Page } from '@playwright/test';
import { apiRequest } from '../support/api';
import { accessTokenFromPage } from '../../../framework/browser-auth';
import { uploadMatterTextDocument } from '../seeds/document-seed';
import { assertNoConsoleErrors, attachConsoleCollector, screenshotEvidence, writeEvidence } from '../support/evidence';
import { ensurePrimaryMatter } from '../seeds/matter-seed';
import { readDocumentLinkProof } from '../proofs';
import { readRunState } from '../support/suite-config';
import { recordCheckpointResult } from '../support/report';

test.describe.configure({ mode: 'serial' });
test.use({ storageState: 'tests/confidence/suites/legal-matter/.auth/owner-with-legal-business.json' });

test.describe('CP5 documents and timeline linking gate', () => {
  test.afterEach(({}, testInfo) => {
    recordCheckpointResult('cp5', testInfo);
  });

  test('links one real uploaded document to the matter and two timeline events without duplicate ledger rows', async ({ page }) => {
    test.setTimeout(240_000);
    const checkpoint = 'cp5';
    const state = readRunState();
    const consoleIssues = attachConsoleCollector(page);

    await page.goto('/my/business/vertical/legal/matters', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    const token = await accessTokenFromPage(page);
    const listMatter = await ensurePrimaryMatter(token, checkpoint);
    const matter = await readMatterApi(token, listMatter.matter_id, checkpoint, 'matter-before-document-upload');
    const uploaded = await uploadMatterTextDocument(token, matter, checkpoint);

    await page.goto(`/my/business/vertical/legal/matters/${matter.matter_id}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: matter.title })).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('body')).toContainText(uploaded.filename, { timeout: 45_000 });
    await screenshotEvidence(page, checkpoint, 'document-visible-before-link.png');

    await page.getByLabel(`Link ${uploaded.filename} to matter`).check();
    await page.getByLabel(`Document role for ${uploaded.filename}`).selectOption('order');
    await saveMatterDocumentLinks(page, matter.matter_id, checkpoint, 'matter-document-link-ui');
    await expect(page.locator('body')).toContainText('Documents linked', { timeout: 30_000 });

    const matterAfterLink = await readMatterApi(token, matter.matter_id, checkpoint, 'matter-after-document-link');
    expect(matterAfterLink.linked_document_ids).toContain(uploaded.documentId);
    expect(matterAfterLink.linked_document_links).toEqual(
      expect.arrayContaining([expect.objectContaining({ document_id: uploaded.documentId, role: 'order' })])
    );
    let proof = await readDocumentLinkProof(state, checkpoint, matter.matter_id, uploaded.documentId, 'after-matter-link');
    expect(proof.document?.document_id).toBe(uploaded.documentId);
    expect(proof.activeUploadedDocumentEntries).toHaveLength(1);
    expect(proof.activeUploadedDocumentEntries[0].source_role).toBe('order');
    expect(proof.matter?.linked_document_ids).toContain(uploaded.documentId);

    await page.getByRole('tab', { name: /^Timeline/i }).click();
    const timelineSelects = page.locator(`select:has(option[value="${uploaded.documentId}"])`);
    await expect(timelineSelects.first()).toBeVisible({ timeout: 30_000 });
    expect(await timelineSelects.count()).toBeGreaterThanOrEqual(2);

    await timelineSelects.nth(0).selectOption(uploaded.documentId);
    await expect(page.locator('body')).toContainText('File linked to hearing');
    await timelineSelects.nth(1).selectOption(uploaded.documentId);
    await expect(page.locator('body')).toContainText('File linked to hearing');
    await screenshotEvidence(page, checkpoint, 'document-linked-to-two-timeline-events.png');

    const timelineAfterTwoLinks = await apiRequest(`/businesses/me/verticals/legal/matters/${matter.matter_id}/timeline`, {
      checkpoint,
      name: 'timeline-after-two-document-links',
      token,
    });
    writeEvidence(checkpoint, 'timeline-after-two-document-links.summary.json', {
      linkedEventCount: timelineEvents(timelineAfterTwoLinks).filter((event: any) =>
        (event.linked_document_ids || []).includes(uploaded.documentId)
      ).length,
    });
    proof = await readDocumentLinkProof(state, checkpoint, matter.matter_id, uploaded.documentId, 'after-two-timeline-links');
    expect(proof.timelineLinkedEvents).toHaveLength(2);
    expect(proof.activeUploadedDocumentEntries).toHaveLength(1);

    await page.getByRole('button', { name: `Remove linked document ${uploaded.filename}` }).first().click();
    await expect(page.locator('body')).toContainText('File removed from hearing');
    proof = await readDocumentLinkProof(state, checkpoint, matter.matter_id, uploaded.documentId, 'after-one-timeline-unlink');
    expect(proof.timelineLinkedEvents).toHaveLength(1);
    expect(proof.activeUploadedDocumentEntries).toHaveLength(1);

    await page.getByRole('button', { name: `Remove linked document ${uploaded.filename}` }).first().click();
    await expect(page.locator('body')).toContainText('File removed from hearing');
    proof = await readDocumentLinkProof(state, checkpoint, matter.matter_id, uploaded.documentId, 'after-all-timeline-unlinked');
    expect(proof.timelineLinkedEvents).toHaveLength(0);
    expect(proof.activeUploadedDocumentEntries).toHaveLength(1);

    await page.getByRole('tab', { name: /^Overview$/i }).click();
    await page.getByLabel(`Link ${uploaded.filename} to matter`).uncheck();
    await saveMatterDocumentLinks(page, matter.matter_id, checkpoint, 'matter-document-unlink-ui');
    await expect(page.locator('body')).toContainText('Documents linked', { timeout: 30_000 });
    await screenshotEvidence(page, checkpoint, 'document-unlinked-final-state.png');

    const matterAfterUnlink = await readMatterApi(token, matter.matter_id, checkpoint, 'matter-after-document-unlink');
    expect(matterAfterUnlink.linked_document_ids).not.toContain(uploaded.documentId);
    proof = await readDocumentLinkProof(state, checkpoint, matter.matter_id, uploaded.documentId, 'after-matter-unlink');
    expect(proof.timelineLinkedEvents).toHaveLength(0);
    expect(proof.activeUploadedDocumentEntries).toHaveLength(0);
    expect(proof.uploadedDocumentEntries[0]?.deleted_at).toBeTruthy();

    assertNoConsoleErrors(checkpoint, consoleIssues);
  });
});

async function saveMatterDocumentLinks(
  page: Page,
  matterId: string,
  checkpoint: string,
  name: string
): Promise<void> {
  const responsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().includes(`/businesses/me/verticals/legal/matters/${matterId}/documents/link`),
    { timeout: 60_000 }
  );
  await page.getByRole('button', { name: /^Save document links$/i }).click();
  const response = await responsePromise;
  const payload = await response.json();
  writeEvidence(checkpoint, `${name}.api-trace.json`, {
    response: payload,
    status: response.status(),
    url: response.url(),
  });
  expect(response.ok()).toBe(true);
}

async function readMatterApi(token: string, matterId: string, checkpoint: string, name: string): Promise<any> {
  const response = await apiRequest(`/businesses/me/verticals/legal/matters/${matterId}`, {
    checkpoint,
    name,
    token,
  });
  return response?.data?.matter || response?.matter;
}

function timelineEvents(response: any): any[] {
  return response?.data?.timeline_events || response?.timeline_events || [];
}
