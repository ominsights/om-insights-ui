import { LegalMatterDetailTab, LegalMatterPrimaryAction } from '../models/legal-matter.model';

export function isLegalMatterDetailTab(value: string | null | undefined): value is LegalMatterDetailTab {
  return value === 'overview' || value === 'timeline' || value === 'obligations' || value === 'readiness';
}

export function legalMatterPrimaryActionIcon(action: LegalMatterPrimaryAction | null): string {
  if (!action) {
    return 'arrow-right';
  }
  if (action.key === 'review_court_updates') return 'scan-search';
  if (action.key === 'review_directions') return 'list-checks';
  if (action.key === 'capture_outcome') return 'notebook-pen';
  if (action.key === 'prepare_for_hearing') return 'shield-check';
  if (action.key === 'sync_court_record') return 'refresh-cw';
  if (action.key === 'ask_ai') return 'sparkles';
  return 'arrow-right';
}
