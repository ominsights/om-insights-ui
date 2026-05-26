import path from 'node:path';
import {
  assertProductionSafety,
  readRunStateFromPath,
  resolveBaseConfig,
  writeRunState,
} from '../../../framework/suite-config';
import type { ConfidenceBaseConfig, ConfidenceRunState } from '../../../framework/types';

export const PRIMARY_CNR = 'APGU170000142019';
export const LEGAL_MATTER_SUITE_DIR = path.resolve('tests/confidence/suites/legal-matter');
export const LEGAL_MATTER_RUN_STATE_PATH = path.join(LEGAL_MATTER_SUITE_DIR, '.auth', 'run-state.json');
export const LEGAL_MATTER_AUTH_STATE_PATH = path.join(
  LEGAL_MATTER_SUITE_DIR,
  '.auth',
  'owner-with-legal-business.json'
);

export interface LegalMatterConfidenceConfig extends ConfidenceBaseConfig {
  primaryCnr: string;
  requireLiveProvider: boolean;
}

export interface LegalMatterRunState extends ConfidenceRunState, LegalMatterConfidenceConfig {}

export function resolveConfig(): LegalMatterConfidenceConfig {
  const base = resolveBaseConfig({
    authStateFileName: 'owner-with-legal-business.json',
    businessArea: 'Shivajinagar',
    businessCity: 'Pune',
    businessDomain: 'legal',
    businessSubdomain: 'litigation',
    defaultBusinessName: (runId) => `LMC ${runId.slice(-6)} Legal QA`,
    defaultOwnerName: (runId) => `LMC Lawyer ${runId.slice(-5)}`,
    defaultOwnerPassword: (runId) => `MatterReady#${runId.slice(-6)}1Aa`,
    envPrefix: 'LMC',
    runIdPrefix: 'lmc',
    suiteDir: LEGAL_MATTER_SUITE_DIR,
    suiteName: 'Legal Matter Confidence',
  });

  return {
    ...base,
    primaryCnr: process.env['LMC_PRIMARY_CNR'] || PRIMARY_CNR,
    requireLiveProvider: process.env['LMC_REQUIRE_LIVE_PROVIDER'] === 'true',
  };
}

export function readRunState(): LegalMatterRunState {
  return readRunStateFromPath<LegalMatterRunState>(LEGAL_MATTER_RUN_STATE_PATH, 'legal matter confidence');
}

export { assertProductionSafety, writeRunState };
