import fs from 'node:fs';
import { readRunState } from './config';
import { writeEvidence } from './evidence';
import { assertNoRunDataRemains, cleanupRunData } from './mongo-cleanup';

async function globalTeardown(): Promise<void> {
  if (!fs.existsSync('tests/verticals/legal/matter-confidence/.auth/run-state.json')) {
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
