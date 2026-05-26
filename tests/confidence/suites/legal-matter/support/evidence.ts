import { createEvidenceTools } from '../../../framework/evidence';
import { readRunState } from './suite-config';

export const {
  assertNoConsoleErrors,
  attachConsoleCollector,
  checkpointDir,
  sanitizeForEvidence,
  screenshotEvidence,
  writeEvidence,
} = createEvidenceTools(readRunState);

export type { ConsoleIssue } from '../../../framework/evidence';
