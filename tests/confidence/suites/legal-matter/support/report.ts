import { createCheckpointReporter } from '../../../framework/report';
import { readRunState, type LegalMatterRunState } from './suite-config';

export const recordCheckpointResult = createCheckpointReporter<LegalMatterRunState>({
  defectIdPrefix: 'LMC',
  readRunState,
  reportTitle: 'Legal Matter Confidence Report',
  summaryLines: (state) => [`CNR: ${state.primaryCnr}`],
});
