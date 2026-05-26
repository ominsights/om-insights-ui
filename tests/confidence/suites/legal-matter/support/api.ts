import { createApiClient } from '../../../framework/api-client';
import { readRunState } from './suite-config';
import { sanitizeForEvidence, writeEvidence } from './evidence';

export const {
  apiRequest,
  authMe,
  extractTokenData,
  fileProcessingHealthTrace,
  healthTrace,
  login,
} = createApiClient({
  readRunState,
  sanitizeForEvidence,
  writeEvidence,
});

export type { ApiRequestOptions, ApiTrace } from '../../../framework/api-client';
