import { apiRequest } from '../support/api';
import { readRunState } from '../support/suite-config';

export async function ensurePrimaryMatter(token: string, checkpoint: string): Promise<any> {
  const state = readRunState();
  const listResponse = await apiRequest(
    `/businesses/me/verticals/legal/matters?q=${encodeURIComponent(state.primaryCnr)}&page=1&page_size=25`,
    { checkpoint, name: 'matter-list-for-checkpoint', token }
  );
  const existingMatter = (listResponse?.data?.matters || listResponse?.matters || []).find(
    (matter: any) => matter.cnr_number === state.primaryCnr
  );
  if (existingMatter) {
    return existingMatter;
  }

  const preview = await apiRequest('/businesses/me/verticals/legal/matters/import-cnr/preview', {
    body: { cnr_number: state.primaryCnr },
    checkpoint,
    method: 'POST',
    name: 'primary-matter-bootstrap-preview',
    token,
  });
  let previewData = preview?.data || preview;
  for (let attempt = 0; previewData?.status !== 'ready' && previewData?.refresh_snapshot_id && attempt < 4; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, Math.min(previewData.retry_after_seconds || 10, 30) * 1000));
    const checked = await apiRequest(
      `/businesses/me/verticals/legal/matters/import-cnr/preview/${previewData.refresh_snapshot_id}`,
      {
        body: {},
        checkpoint,
        method: 'POST',
        name: 'primary-matter-bootstrap-preview-check',
        token,
      }
    );
    previewData = checked?.data || checked;
  }
  const snapshotId = previewData?.snapshot_id;
  if (!snapshotId) {
    throw new Error(`Could not bootstrap primary matter; preview returned no snapshot_id.`);
  }
  const confirm = await apiRequest('/businesses/me/verticals/legal/matters/import-cnr/confirm', {
    body: { client_role: 'petitioner', snapshot_id: snapshotId },
    checkpoint,
    method: 'POST',
    name: 'primary-matter-bootstrap-confirm',
    token,
  });
  return confirm?.data?.matter || confirm?.matter;
}
