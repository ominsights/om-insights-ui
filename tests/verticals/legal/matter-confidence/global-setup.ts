import { apiRequest } from './api';
import { ensureQaLegalIdentity } from './auth-setup';
import { assertProductionSafety, resolveConfig, writeRunState } from './config';
import { writeEvidence } from './evidence';
import { withDb } from './mongo-client';
import { cleanupRunData } from './mongo-cleanup';

async function globalSetup(): Promise<void> {
  const config = resolveConfig();
  assertProductionSafety(config);

  await apiRequest('/health', { config, root: true });
  await apiRequest('/health/ready', { config, root: true });
  await withDb(config, async (db) => {
    await db.command({ ping: 1 });
    await db.collection('vertical_legal_matters').findOne({});
  });

  await cleanupRunData(config);
  const identity = await ensureQaLegalIdentity(config);
  const state = {
    ...config,
    businessId: identity.businessId,
    createdAt: new Date().toISOString(),
    userId: identity.userId,
  };
  writeRunState(state);
  writeEvidence('cp0', 'global-setup.json', {
    apiBaseUrl: state.apiBaseUrl,
    bsBaseUrl: state.bsBaseUrl,
    businessId: state.businessId,
    mongoDatabase: state.mongoDatabase,
    ownerEmail: state.ownerEmail,
    primaryCnr: state.primaryCnr,
    requireLiveProvider: state.requireLiveProvider,
    runId: state.runId,
    uiBaseUrl: state.uiBaseUrl,
    userId: state.userId,
  });
}

export default globalSetup;
