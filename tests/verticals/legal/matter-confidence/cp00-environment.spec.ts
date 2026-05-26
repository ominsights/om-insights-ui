import { expect, test } from '@playwright/test';
import { apiRequest, fileProcessingHealthTrace, healthTrace } from './api';
import { assertProductionSafety, readRunState } from './config';
import { assertNoConsoleErrors, attachConsoleCollector, screenshotEvidence, writeEvidence } from './evidence';
import { withDb } from './mongo-client';
import { readMongoProof } from './mongo-proofs';
import { recordCheckpointResult } from './report';

test.describe('CP0 environment and safety gate', () => {
  test.afterEach(({}, testInfo) => {
    recordCheckpointResult('cp0', testInfo);
  });

  test('uses real local services and reads real Mongo collections', async ({ page }) => {
    const checkpoint = 'cp0';
    const state = readRunState();
    const consoleIssues = attachConsoleCollector(page);

    assertProductionSafety(state);
    await healthTrace(state, checkpoint);
    await fileProcessingHealthTrace(state, checkpoint);

    const root = await apiRequest('/', { checkpoint, name: 'business-service-root', root: true });
    expect(root?.status).toBe('running');

    await withDb(state, async (db) => {
      const ping = await db.command({ ping: 1 });
      const collectionNames = await db.listCollections({}, { nameOnly: true }).toArray();
      const qaUser = await db.collection('users').findOne({ email: state.ownerEmail }, { projection: { password_hash: 0 } });
      writeEvidence(checkpoint, 'mongo-read-proof.json', {
        collectionNames: collectionNames.map((entry) => entry.name).sort(),
        ping,
        qaUser,
      });
      expect(ping.ok).toBe(1);
      expect(qaUser?.email).toBe(state.ownerEmail);
    });

    await readMongoProof(state, checkpoint);

    await page.goto('/');
    await expect(page.getByText(/OmInsights/i).first()).toBeVisible();
    await screenshotEvidence(page, checkpoint);
    assertNoConsoleErrors(checkpoint, consoleIssues);
  });
});
