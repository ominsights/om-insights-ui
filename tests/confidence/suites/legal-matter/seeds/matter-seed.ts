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
    body: { cnr_number: state.primaryCnr, refresh_if_missing: true },
    checkpoint,
    method: 'POST',
    name: 'primary-matter-bootstrap-preview',
    token,
  });
  const snapshotId = preview?.data?.snapshot_id || preview?.snapshot_id;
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
