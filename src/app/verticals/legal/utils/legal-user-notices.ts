/**
 * Browser-side guard for Legal user-facing trust notices.
 *
 * Business Service is the primary source of safe notice copy. This utility is
 * the final UI allowlist so internal diagnostics, parser messages, or service
 * names cannot be rendered just because they arrived in a warning-like object.
 */

export interface LegalUserNotice {
  code: string;
  severity?: 'info' | 'warning' | 'high' | string | null;
  message?: string | null;
  action?: 'retry' | 'wait' | 'review_sources' | 'none' | string | null;
}

const NOTICE_MESSAGES: Record<string, string> = {
  LEGAL_MATTER_SUMMARY_STALE: 'This brief is from an earlier court snapshot. Update it before relying on new court material.',
  LEGAL_SUMMARY_DELTA_DOCUMENT_EVIDENCE_NOT_COVERED: 'One linked document is not searchable yet, so it was not used in this refresh.',
  LEGAL_MATTER_INTELLIGENCE_SOURCE_CHANGED: 'The matter changed while the brief was being prepared. Start a new update.',
  LEGAL_MATTER_INTELLIGENCE_RESEARCH_UNAVAILABLE: 'Legal research could not be included. The matter record remains available.',
  LEGAL_MATTER_INTELLIGENCE_RESEARCH_EMPTY: 'Legal research did not return usable authority material for this brief.',
  LEGAL_MATTER_INTELLIGENCE_RESEARCH_FAILED: 'Legal research could not be included. The matter record remains available.',
  LEGAL_MATTER_INTELLIGENCE_RESEARCH_NO_AUTHORITIES: 'No usable authorities were added from legal research.',
  LEGAL_MATTER_INTELLIGENCE_RESEARCH_NOT_INCLUDED: 'Legal research could not be included. The matter record remains available.',
  LEGAL_MATTER_INTELLIGENCE_PREPARATION_UNAVAILABLE: 'The brief could not be prepared right now. Try again.',
  LEGAL_MATTER_INTELLIGENCE_QUEUE_UNAVAILABLE: 'The brief update could not be started. Try again.',
  LEGAL_MATTER_INTELLIGENCE_SOURCE_UNAVAILABLE: 'The latest matter material could not be read. Try again.',
  LEGAL_MATTER_INTELLIGENCE_PREPARATION_FAILED: 'The brief could not be prepared from the latest material. Try again.',
  LEGAL_SUMMARY_TEMPORAL_GUARD_APPLIED: 'Court-date wording was adjusted to match the checked record.',
  LEGAL_SUMMARY_OVERDUE_LISTING_GUARD_APPLIED: 'Listing-date wording was adjusted because the checked date is already past.',
  LEGAL_SUMMARY_PAST_SOURCE_LISTING_GUARD_APPLIED: 'Listing-date wording was adjusted because the source-listed date is historical.',
};

export function legalNoticeCode(notice: unknown): string {
  if (!notice || typeof notice !== 'object') return '';
  const record = notice as Record<string, unknown>;
  return typeof record['code'] === 'string' ? record['code'].trim() : '';
}

export function legalNoticeMessage(notice: unknown): string {
  const code = legalNoticeCode(notice);
  return NOTICE_MESSAGES[code] ?? '';
}
