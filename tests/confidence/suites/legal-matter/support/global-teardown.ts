import fs from 'node:fs';
import { LEGAL_MATTER_RUN_STATE_PATH, readRunState } from './suite-config';
import { writeEvidence } from './evidence';
import { assertNoRunDataRemains, cleanupRunData } from './mongo-cleanup';

async function globalTeardown(): Promise<void> {
  if (!fs.existsSync(LEGAL_MATTER_RUN_STATE_PATH)) {
    return;
  }
  const state = readRunState();
  await cleanupRunData(state);
  await assertNoRunDataRemains(state, 'cp11-cleanup');
  writeEvidence('cp11-cleanup', 'teardown.json', {
    cleanedAt: new Date().toISOString(),
    runId: state.runId,
  });
}

export default globalTeardown;
