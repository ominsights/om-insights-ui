import { readRunState } from '../support/suite-config';
import { sanitizeForEvidence, writeEvidence } from '../support/evidence';
import { apiRequest } from '../support/api';

export async function uploadMatterTextDocument(
  token: string,
  matter: any,
  checkpoint: string
): Promise<{ documentId: string; filename: string; response: any }> {
  const state = readRunState();
  if (!matter?.linked_project_id) {
    throw new Error('Primary matter has no linked_project_id for document upload setup.');
  }
  const filename = `lmc-${state.runId}-${checkpoint}-hearing-note.txt`;
  const form = new FormData();
  form.set('project_id', matter.linked_project_id);
  form.set(
    'file',
    new File(
      [
        [
          `OmInsights legal matter confidence test document for ${state.primaryCnr}.`,
          `Checkpoint: ${checkpoint}.`,
          'This file is intentionally small and source-backed.',
          'It mentions IA 12/2025, R2 notice, and fresh summons fees for CP5 document-link verification.',
        ].join('\n'),
      ],
      filename,
      { type: 'text/plain' }
    )
  );

  const url = `${state.apiBaseUrl}/businesses/me/documents`;
  const response = await fetch(url, {
    body: form,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    method: 'POST',
  });
  const text = await response.text();
  const payload = text ? parseJson(text) : null;
  writeEvidence(checkpoint, 'document-upload.api-trace.json', sanitizeForEvidence({
    filename,
    method: 'POST',
    projectId: matter.linked_project_id,
    response: payload,
    status: response.status,
    url,
  }));
  if (!response.ok) {
    throw new Error(`Document upload failed with ${response.status}: ${text.slice(0, 500)}`);
  }

  const data = (payload as any)?.data || payload;
  const documentId = data?.document_id || data?.id;
  if (!documentId) {
    throw new Error('Document upload response did not include document_id.');
  }
  return { documentId, filename, response: payload };
}

export async function waitForDocumentProcessed(
  token: string,
  documentId: string,
  checkpoint: string,
  options: { timeoutMs?: number } = {}
): Promise<any> {
  const timeoutMs = options.timeoutMs ?? 120_000;
  const startedAt = Date.now();
  let lastDocument: any = null;

  while (Date.now() - startedAt < timeoutMs) {
    const response = await apiRequest(`/businesses/me/documents/${documentId}`, {
      checkpoint,
      name: 'document-processing-status',
      token,
    });
    lastDocument = response?.data || response;
    if (['processed', 'completed'].includes(lastDocument?.status)) {
      writeEvidence(checkpoint, 'document-processing-complete.json', {
        documentId,
        durationMs: Date.now() - startedAt,
        status: lastDocument.status,
      });
      return lastDocument;
    }
    if (lastDocument?.status === 'failed') {
      throw new Error(`Document ${documentId} processing failed: ${lastDocument.processing_error || 'unknown error'}`);
    }
    await delay(3_000);
  }

  throw new Error(`Document ${documentId} was not processed within ${timeoutMs}ms. Last status: ${lastDocument?.status || 'unknown'}`);
}

export async function readParsedDocumentContent(
  token: string,
  documentId: string,
  checkpoint: string,
): Promise<string> {
  const response = await apiRequest(`/businesses/me/documents/${documentId}/parsed`, {
    checkpoint,
    name: 'document-parsed-content',
    token,
  });
  const content = response?.data?.content || response?.content || '';
  if (!content) {
    throw new Error(`Document ${documentId} parsed content is empty.`);
  }
  return String(content);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
