import { ensureQaBusinessIdentity } from '../../../framework/auth';
import { withDb } from '../../../framework/mongo-client';
import { apiRequest, authMe, extractTokenData, fileProcessingHealthTrace, healthTrace, login } from './api';
import { assertProductionSafety, resolveConfig, writeRunState } from './suite-config';
import { writeEvidence } from './evidence';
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
  const identity = await ensureQaBusinessIdentity(config, {
    apiRequest,
    authMe,
    extractTokenData,
    fileProcessingHealthTrace,
    healthTrace,
    login,
  });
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
