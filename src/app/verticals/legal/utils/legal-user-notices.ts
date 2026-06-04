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
  LEGAL_MATTER_SUMMARY_STALE: 'New checked material is available for this brief.',
  LEGAL_SUMMARY_DELTA_DOCUMENT_EVIDENCE_NOT_COVERED: 'One linked document is not searchable yet, so it was not included in this update.',
  LEGAL_MATTER_INTELLIGENCE_SOURCE_CHANGED: 'The matter changed while the brief was being prepared. Start a new update.',
  LEGAL_MATTER_INTELLIGENCE_RESEARCH_UNAVAILABLE: 'Legal authorities were not updated. Update the brief again if authorities are needed.',
  LEGAL_MATTER_INTELLIGENCE_RESEARCH_EMPTY: 'No matching legal authorities were found from the available case material. Upload pleadings, orders, or offence/section details to improve authority lookup.',
  LEGAL_MATTER_INTELLIGENCE_RESEARCH_FAILED: 'Legal authorities were not updated. Update the brief again if authorities are needed.',
  LEGAL_MATTER_INTELLIGENCE_RESEARCH_NO_AUTHORITIES: 'No matching legal authorities were found from the available case material. Upload pleadings, orders, or offence/section details to improve authority lookup.',
  LEGAL_MATTER_INTELLIGENCE_RESEARCH_NOT_INCLUDED: 'Legal authorities were not updated. Update the brief again if authorities are needed.',
  LEGAL_MATTER_INTELLIGENCE_PREPARATION_UNAVAILABLE: 'The brief could not be prepared right now. Try again.',
  LEGAL_MATTER_INTELLIGENCE_QUEUE_UNAVAILABLE: 'The brief update could not be started. Try again.',
  LEGAL_MATTER_INTELLIGENCE_SOURCE_UNAVAILABLE: 'The latest matter material could not be read. Try again.',
  LEGAL_MATTER_INTELLIGENCE_PREPARATION_FAILED: 'The brief could not be prepared from the latest material. Try again.',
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
