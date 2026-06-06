/**
 * Legal vertical UI contracts for matters, timelines, parties, linked documents,
 * readiness data, imports, sync results, and Business Service legal responses.
 */
export type LegalMatterType = 'litigation' | 'advisory' | 'transactional' | 'arbitration';
export type LegalMatterStatus = 'active' | 'disposed' | 'stayed' | 'inactive_over_limit';
export type LegalCaseLifecycleState = 'active' | 'disposed' | 'stayed' | 'abated' | 'transferred' | 'unknown';
export type LegalDispositionKind =
  | 'default_dismissal'
  | 'merits_dismissal'
  | 'decreed'
  | 'allowed'
  | 'withdrawn'
  | 'compromised'
  | 'abated'
  | 'transferred'
  | 'rejected'
  | 'infructuous'
  | 'acquitted'
  | 'convicted'
  | 'discharged'
  | 'other';
export type LegalCourtType =
  | 'supreme_court'
  | 'high_court'
  | 'district_court'
  | 'tribunal'
  | 'consumer_forum'
  | 'nclt'
  | 'arbitration'
  | 'other';
export type LegalClientRole =
  | 'petitioner'
  | 'respondent'
  | 'applicant'
  | 'complainant'
  | 'accused'
  | 'appellant'
  | 'defendant'
  | 'claimant'
  | 'other';
export type LegalTrustState =
  | 'provider_verified'
  | 'user_verified'
  | 'ai_inferred'
  | 'unreviewed'
  | 'stale'
  | 'verified'
  | 'ai_extracted_needs_review'
  | 'cannot_determine'
  | 'conflicting_sources'
  | 'manual';
export type LegalObligationReviewDecision = 'accept' | 'dismiss' | 'verified' | 'dismissed' | 'edited' | 'cannot_determine';
export type LegalMatterDocumentRole = 'pleading' | 'order' | 'evidence' | 'correspondence' | 'note' | 'other';
export type LegalMatterCheckUpdatesStatus =
  | 'changes_found'
  | 'no_changes'
  | 'no_cnr'
  | 'provider_unavailable'
  | 'refresh_requested'
  | 'refreshing'
  | 'refresh_timeout'
  | 'not_found_after_refresh';
export type LegalTimelineImportance = 'normal' | 'important' | 'critical';
export type LegalMatterIntelligenceRunStatus = 'none' | 'queued' | 'pending' | 'completed' | 'failed';
export type LegalMatterIntelligenceRefreshMode =
  | 'no_new_sources'
  | 'initial_retry_required'
  | 'delta_aware_refresh';
export type LegalBriefSourceStatus =
  | 'clean'
  | 'brief_update_available'
  | 'source_text_pending'
  | 'initial_import_settling'
  | string;
export type LegalRepresentationSide = 'petitioner' | 'respondent';
export type LegalRepresentationSelectionMode = 'single' | 'multiple' | 'all_on_side';
export type LegalRepresentationStatus = 'confirmed' | 'needs_review';
export type LegalReadinessSourceType =
  | 'matter_field'
  | 'court_order'
  | 'timeline_event'
  | 'change_signal'
  | 'uploaded_document'
  | 'obligation'
  | 'authority';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

export interface LegalMatterObligationSummary {
  confirmed: number;
  candidates: number;
  confirmed_past_due: number;
  candidate_past_suggested: number;
  proof_linked: number;
}

export type LegalMatterPrimaryActionKey =
  | 'review_court_updates'
  | 'review_directions'
  | 'capture_outcome'
  | 'prepare_for_hearing'
  | 'sync_court_record'
  | 'view_timeline'
  | 'ask_ai'
  | string;

export type LegalMatterDetailTab = 'overview' | 'timeline' | 'obligations' | 'readiness';

export interface LegalMatterPrimaryAction {
  key: LegalMatterPrimaryActionKey;
  label: string;
  route?: string | null;
  query_params?: Record<string, string | number | boolean | null> | null;
  target_tab?: LegalMatterDetailTab | null;
  disabled?: boolean;
  reason?: string | null;
}

export interface LegalMatter {
  matter_id: string;
  business_id: string;
  title: string;
  matter_type: LegalMatterType;
  status: LegalMatterStatus;
  court_type: LegalCourtType;
  court_name: string;
  case_type?: string | null;
  case_type_full?: string | null;
  case_number?: string | null;
  cnr_number?: string | null;
  filing_number?: string | null;
  registration_number?: string | null;
  client_name: string;
  client_role: LegalClientRole;
  opponent_name?: string | null;
  representation_context?: LegalMatterRepresentationContext | null;
  petitioners: string[];
  respondents: string[];
  advocates?: string[];
  respondent_advocates?: string[];
  next_date?: string | null;
  limitation_date?: string | null;
  filing_date?: string | null;
  registration_date?: string | null;
  decision_date?: string | null;
  first_hearing_date?: string | null;
  last_hearing_date?: string | null;
  provider_data_modified_at?: string | null;
  linked_project_id?: string | null;
  linked_document_ids: string[];
  linked_document_links: LegalMatterDocumentLink[];
  practice_area?: string | null;
  notes?: string | null;
  tags: string[];
  next_date_source?: string | null;
  last_verified_at?: string | null;
  import_snapshot_id?: string | null;
  import_provider?: string | null;
  provider?: string | null;
  imported_at?: string | null;
  last_synced_at?: string | null;
  last_sync_failed_at?: string | null;
  sync_status?: string | null;
  last_diffed_court_snapshot_id?: string | null;
  last_court_source_diff_base_snapshot_id?: string | null;
  last_court_source_diff_at?: string | null;
  last_court_source_diff_count?: number;
  last_material_court_source_diff_count?: number;
  pending_brief_update_source_count?: number;
  last_intelligence_brief_refreshed_at?: string | null;
  brief_source_status?: LegalBriefSourceStatus;
  brief_source_checked_at?: string | null;
  last_refresh_snapshot_id?: string | null;
  trust_state?: LegalTrustState | null;
  unreviewed_change_signal_count: number;
  obligation_summary?: LegalMatterObligationSummary | null;
  primary_action?: LegalMatterPrimaryAction | null;
  summary_line?: string | null;
  latest_change_signal_at?: string | null;
  case_lifecycle?: LegalCaseLifecycleSignal | null;
  district?: string | null;
  state?: string | null;
  judges?: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LegalMatterPartyRef {
  party_ref: string;
  side: LegalRepresentationSide;
  ordinal: number;
  name: string;
  source_party_key?: string | null;
  serial?: string | null;
}

export interface LegalMatterRepresentationContext {
  source: 'court_record_selection' | 'manual';
  status: LegalRepresentationStatus;
  represented_side: LegalRepresentationSide;
  selection_mode: LegalRepresentationSelectionMode;
  represented_parties: LegalMatterPartyRef[];
  display: {
    client_name: string;
    client_role: LegalClientRole;
    opponent_name?: string | null;
  };
  confirmed_at?: string | null;
  updated_at?: string | null;
  source_snapshot_id?: string | null;
  version: string;
  metadata?: Record<string, unknown>;
}

export interface LegalMatterIntelligenceItem {
  text: string;
  label?: string | null;
  detail?: string | null;
  severity?: string | null;
  source_refs: Array<Record<string, unknown> | string>;
  stable_key?: string | null;
  resolution_status?: string | null;
  why_it_matters?: string | null;
  source_label?: string | null;
  source_url?: string | null;
  provider?: string | null;
  display_rank?: number | null;
  below_display_cap?: boolean;
  display_reason?: string | null;
  change_status?: 'new' | 'updated' | 'resolved' | string | null;
  change_reason?: string | null;
  changed_at?: string | null;
  resolved_at?: string | null;
  resolved_reason?: string | null;
  resolved_source_refs?: Array<Record<string, unknown> | string>;
}

export interface LegalMatterIntelligenceSource {
  label: string;
  type?: string | null;
  source_id?: string | null;
  locator?: string | null;
  url?: string | null;
}

export interface LegalMatterObligationSourceRef {
  type: string;
  source_id: string;
  locator?: string | null;
  label?: string | null;
  url?: string | null;
}

export interface LegalMatterObligationSourceLabel {
  label?: string | null;
  type?: string | null;
  source_id?: string | null;
  locator?: string | null;
  url?: string | null;
}

export interface LegalMatterIntelligenceAuthority {
  title: string;
  citation?: string | null;
  court?: string | null;
  ratio?: string | null;
  applies_to_matter?: string | null;
  provider?: string | null;
  source_label?: string | null;
  source_url?: string | null;
  display_rank?: number | null;
}

export interface LegalMatterIntelligenceChange {
  section: string;
  operation?: string | null;
  stable_key?: string | null;
  reason?: string | null;
  source_refs: Array<Record<string, unknown> | string>;
}

export interface LegalMatterIntelligenceChangeSummary {
  update_scope?: 'initial' | 'none' | 'minor' | 'material' | 'major' | string | null;
  headline?: string | null;
  total_changes: number;
  risk_changes: number;
  attention_changes: number;
  issue_changes: number;
  source_ref_changes: number;
  no_safe_changes: boolean;
  no_safe_changes_message?: string | null;
  changed_sections: string[];
  stable_sections_preserved: string[];
}

export interface LegalMatterIntelligenceBrief {
  summary_id: string;
  matter_id: string;
  generated_at?: string | null;
  generation_mode: 'initial' | 'delta_aware_refresh' | string;
  refresh_reason: 'initial_import' | 'manual_refresh' | 'manual_initial_retry' | string;
  one_line_takeaway?: string | null;
  current_position?: string | null;
  client_position?: string | null;
  case_overview?: string | null;
  key_issues: LegalMatterIntelligenceItem[];
  risks_to_watch: LegalMatterIntelligenceItem[];
  lawyer_attention_points: LegalMatterIntelligenceItem[];
  missing_materials: LegalMatterIntelligenceItem[];
  authorities_to_verify: LegalMatterIntelligenceItem[];
  authority_cards: LegalMatterIntelligenceAuthority[];
  supporting_law?: string | null;
  checked_material_summary: string[];
  sources_checked: LegalMatterIntelligenceSource[];
  change_log: LegalMatterIntelligenceChange[];
  change_summary: LegalMatterIntelligenceChangeSummary;
  warnings: Array<Record<string, unknown>>;
  source_count: number;
}

export interface LegalMatterUserNotice {
  code: string;
  severity: 'info' | 'warning' | 'high' | string;
  message: string;
  action: 'retry' | 'wait' | 'review_sources' | 'none' | string;
}

export interface LegalMatterIntelligenceStatus {
  run_status: LegalMatterIntelligenceRunStatus;
  latest_summary_id?: string | null;
  active_summary_id?: string | null;
  active_run_status?: LegalMatterIntelligenceRunStatus | null;
  failure_notice?: LegalMatterUserNotice | null;
  refresh_failure_notice?: LegalMatterUserNotice | null;
  refresh_failed_at?: string | null;
  queued_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  updated_at?: string | null;
}

export interface LegalMatterSourceDeltaSummary {
  headline: string;
  attention_level: 'none' | 'info' | 'action' | string;
  primary_change_type?: string | null;
  added_count: number;
  removed_count: number;
  content_changed_count: number;
  context_changed_count: number;
  processing_enriched_count: number;
  initial_import_settling_count?: number;
  quiet_count: number;
  court_signal_count: number;
}

export interface LegalMatterIntelligenceRefreshStatus {
  refresh_status?: 'queued' | 'pending' | 'completed' | 'failed' | 'no_new_sources' | 'brief_update_available' | 'source_text_pending' | 'initial_import_settling' | string;
  latest_summary_id?: string | null;
  summary_id?: string | null;
  base_summary_id?: string | null;
  source_delta_count: number;
  source_change_types: string[];
  can_refresh: boolean;
  refresh_mode: LegalMatterIntelligenceRefreshMode;
  generation_mode?: 'initial' | 'delta_aware_refresh' | string | null;
  research_policy?: 'bounded_research' | 'reuse_existing' | 'no_research' | string | null;
  brief_source_status: LegalBriefSourceStatus;
  source_delta_summary?: LegalMatterSourceDeltaSummary | null;
  brief_change_summary?: Record<string, unknown> | null;
  court_signal_count: number;
  highest_signal_severity?: string | null;
  brief_update_source_count: number;
  brief_update_score: number;
  brief_update_reason_codes: string[];
}

export interface LegalMatterIntelligenceResponse {
  brief: LegalMatterIntelligenceBrief | null;
  status: LegalMatterIntelligenceStatus;
  refresh: LegalMatterIntelligenceRefreshStatus;
}

export interface LegalCaseLifecycleSignal {
  state: LegalCaseLifecycleState;
  disposition_kind?: LegalDispositionKind | null;
  event_date?: string | null;
  deadline_date?: string | null;
  deadline_status?: 'upcoming' | 'expired' | 'unknown' | null;
  next_action: string;
  urgency: 'normal' | 'watch' | 'critical';
  confidence: 'high' | 'medium' | 'cannot_determine';
  source_refs: string[];
}

export interface LegalMatterDocumentLink {
  document_id: string;
  role: LegalMatterDocumentRole;
}

export interface LegalProviderWarning {
  code: string;
  message: string;
  field?: string | null;
  trust_state: LegalTrustState;
}

export interface LegalMatterSourceSnapshotWarning {
  code: string;
  message: string;
  trust_state: LegalTrustState;
}

// Lean BS-owned court truth for import preview. The UI may hide nulls and let
// lawyers choose the represented side, but it must not enrich these fields from
// raw provider labels or local inference.
export interface LegalCourtRecordFacts {
  cnr_number: string;
  case_status: string;
  case_status_label?: string | null;
  petitioners: string[];
  respondents: string[];
  case_type: string;
  case_type_label?: string | null;
  court_name?: string | null;
  court_code: string;
  filing_number: string;
  registration_date: string;
  registration_number?: string | null;
  case_number?: string | null;
  filing_date?: string | null;
  first_hearing_date?: string | null;
  last_hearing_date?: string | null;
  decision_date?: string | null;
  next_date?: string | null;
  advocates: string[];
  judges: string[];
  title?: string | null;
  // Import workflow metadata, not top-line court facts.
  source_warnings: LegalProviderWarning[];
  raw_snapshot_id?: string | null;
  trust_state: LegalTrustState;
}

export interface LegalTimelineEvent {
  event_id?: string;
  matter_id?: string;
  business_id?: string;
  event_type: string;
  event_date?: string | null;
  title: string;
  description?: string | null;
  business_text?: string | null;
  court_officer?: string | null;
  next_purpose?: string | null;
  next_hearing_date?: string | null;
  source_type: string;
  source_ref?: string | null;
  source_snapshot_id?: string | null;
  source_order_id?: string | null;
  source_order_ids?: string[];
  linked_document_id?: string | null;
  linked_document_ids?: string[];
  importance?: LegalTimelineImportance;
  context_reasons?: string[];
  hearing_note?: string | null;
  note_document_ids?: string[];
  note_directions?: string[];
  note_updated_at?: string | null;
  note_updated_by?: string | null;
  confidence?: number | null;
  review_status: string;
  trust_state: LegalTrustState;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface LegalMatterCheckUpdatesResult {
  status: LegalMatterCheckUpdatesStatus;
  message?: string | null;
  checked_at: string;
  matter: LegalMatter;
  snapshot_id?: string | null;
  created_timeline_count: number;
  created_obligation_count: number;
  created_change_signal_count: number;
  changed: boolean;
  source_diff_count?: number;
  material_source_diff_count?: number;
  quiet_source_diff_count?: number;
  noise_filtered_count?: number;
  diff_base_snapshot_id?: string | null;
  refresh_summary?: LegalCourtRefreshSummary | null;
  warnings: LegalProviderWarning[];
}

export interface LegalCourtRefreshSummary {
  headline: string;
  material_changes: number;
  review_signal_count: number;
  last_checked?: string | null;
  fresh_as_of: string;
  diff_base_snapshot_id?: string | null;
  fresh_snapshot_id?: string | null;
}

export interface LegalCourtOrderDraft {
  provider: string;
  order_id?: string | null;
  order_date?: string | null;
  title?: string | null;
  filename?: string | null;
  order_url?: string | null;
  pdf_status?: string | null;
  document_id?: string | null;
  text_available: boolean;
  text_excerpt?: string | null;
  markdown_available: boolean;
  source_ref?: string | null;
  trust_state: LegalTrustState;
  source_warnings: LegalProviderWarning[];
}

export interface LegalObligation {
  action_id?: string;
  matter_id?: string;
  business_id?: string;
  action_type?: string;
  description: string;
  lawyer_action?: string | null;
  obligation_kind?: string | null;
  responsible_party?: string | null;
  owner_user_id?: string | null;
  due_date?: string | null;
  priority?: string;
  status?: string;
  source_event_id?: string | null;
  source_order_id?: string | null;
  source_document_id?: string | null;
  source_order_pdf_status?: string | null;
  source_order_document_id?: string | null;
  source_order_download_attempted_at?: string | null;
  source_order_download_error?: string | null;
  source_snapshot_id?: string | null;
  source_ref?: string | null;
  source_refs?: Array<LegalMatterObligationSourceRef | string | Record<string, unknown>>;
  source_labels?: LegalMatterObligationSourceLabel[];
  source_document_ids?: string[];
  source_event_ids?: string[];
  source_snapshot_ids?: string[];
  obligation_group_key?: string | null;
  source_signature_key?: string | null;
  source_packet_hash?: string | null;
  first_seen_at?: string | null;
  last_seen_at?: string | null;
  last_seen_run_id?: string | null;
  supersedes_action_id?: string | null;
  superseded_by_action_id?: string | null;
  duplicate_of_action_id?: string | null;
  proof_required?: string | null;
  proof_document_ids?: string[];
  confidence?: number | null;
  confidence_label?: 'candidate' | 'needs_careful_review' | 'cannot_determine' | string | null;
  source_coverage?: Record<string, unknown> | null;
  condition?: string | null;
  reasoning_summary?: string | null;
  urgency_reason?: string | null;
  non_compliance_risk?: string | null;
  appears_repeated?: boolean | null;
  likely_already_addressed?: boolean | null;
  is_obligation?: boolean | null;
  relevance?: string | null;
  lifecycle_status?: string | null;
  proof_status?: string | null;
  provenance?: Record<string, unknown> | null;
  review_status: string;
  trust_state: LegalTrustState;
  client_safe_summary?: string | null;
  review_metadata?: Record<string, unknown>;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface LegalDashboardMatterSummary {
  matter_id: string;
  title: string;
  court_name?: string | null;
  cnr_number?: string | null;
  next_date?: string | null;
  hearing_purpose?: string | null;
  status?: string | null;
  sync_status?: string | null;
  lifecycle_state?: LegalCaseLifecycleState | null;
  action_label: string;
  last_synced_at?: string | null;
}

export interface LegalDashboardObligationSummary {
  action_id?: string | null;
  matter_id: string;
  matter_title: string;
  description: string;
  lawyer_action?: string | null;
  due_date?: string | null;
  days_overdue?: number | null;
  priority?: string | null;
  relevance?: string | null;
}

export interface LegalDashboardCoverageGaps {
  matters_without_order_pdf: number;
  linked_order_pdfs: number;
  processed_order_pdfs: number;
  unprocessed_order_pdfs: number;
  obligations_without_proof: number;
}

export interface LegalDashboardSummary {
  as_of: string;
  matter_count: number;
  summarized_matter_count: number;
  active_matter_count: number;
  disposed_needing_action_count: number;
  today: LegalDashboardMatterSummary[];
  this_week: LegalDashboardMatterSummary[];
  upcoming: LegalDashboardMatterSummary[];
  stale_listings: LegalDashboardMatterSummary[];
  overdue_obligations: LegalDashboardObligationSummary[];
  unreviewed_obligations: LegalDashboardObligationSummary[];
  court_updates: LegalDashboardMatterSummary[];
  stale_listing_count: number;
  overdue_obligation_count: number;
  unreviewed_count: number;
  court_updates_count: number;
  coverage_gaps: LegalDashboardCoverageGaps;
  last_activity_at?: string | null;
}

export interface LegalObligationListParams {
  includeDismissed?: boolean;
  reviewStatus?: string;
  lifecycleStatus?: string;
  sourceType?: string;
  limit?: number;
  offset?: number;
}

export interface LegalObligationPage {
  limit: number;
  offset: number;
  total: number;
}

export interface LegalObligationListResponse {
  obligations: LegalObligation[];
  page: LegalObligationPage;
}

export interface RequestLegalObligationReviewPayload {
  idempotency_key?: string;
  force_rerun?: boolean;
}

export interface LegalObligationReviewRun {
  run_id: string;
  status: 'pending' | 'queued' | 'started' | 'completed' | 'partial' | 'failed' | 'superseded' | 'skipped' | string;
  message?: string | null;
  workflow_kind?: string;
  source_packet_hash?: string | null;
  source_scope_key?: string | null;
  source_coverage?: Record<string, unknown>;
  candidates_produced: number;
  candidates_created: number;
  candidates_updated: number;
  candidates_linked_to_existing: number;
  candidates_downgraded: number;
  candidates_rejected: number;
  degradation_level: 'none' | 'partial' | 'full' | string;
  degraded_reason?: string | null;
  queued_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  can_review_sources: boolean;
  notice?: Record<string, unknown> | null;
}

export interface LegalChangeSignal {
  change_id?: string;
  matter_id?: string;
  business_id?: string;
  change_kind: string;
  title: string;
  description?: string | null;
  detected_at: string;
  source_type: string;
  source_ref?: string | null;
  source_snapshot_id?: string | null;
  previous_value?: unknown;
  new_value?: unknown;
  severity?: 'critical' | 'high' | 'medium' | 'low' | string | null;
  urgency?: 'urgent' | 'soon' | 'normal' | string | null;
  materiality_score?: number | null;
  reason_codes?: string[];
  action_hint?: string | null;
  review_by?: string | null;
  source_refs?: string[];
  trust_state: LegalTrustState;
  is_new_since_last_review: boolean;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface LegalMatterImportPreview {
  status: 'ready';
  snapshot_id: string;
  snapshot_expires_at: string;
  provider: string;
  checked_at: string;
  court_record_facts: LegalCourtRecordFacts;
  party_selection_options: LegalMatterImportPartySelectionOptions;
  timeline_events: LegalTimelineEvent[];
  orders: LegalCourtOrderDraft[];
  obligation_candidates: LegalObligation[];
  change_signals: LegalChangeSignal[];
  warnings: LegalProviderWarning[];
}

export interface LegalMatterImportPartyOption {
  party_ref: string;
  ordinal: number;
  name: string;
  serial?: string | null;
}

export interface LegalMatterImportPartySelectionOptions {
  petitioners: LegalMatterImportPartyOption[];
  respondents: LegalMatterImportPartyOption[];
  recommended_side?: LegalRepresentationSide | null;
  warnings: string[];
}

export interface LegalMatterRepresentationSelectionPayload {
  represented_side: LegalRepresentationSide;
  selected_party_refs: string[];
  selection_mode: LegalRepresentationSelectionMode;
}

export interface LegalMatterImportCandidate {
  cnr_number?: string | null;
  title?: string | null;
  court_name?: string | null;
  court_code?: string | null;
  case_type?: string | null;
  case_number?: string | null;
  status?: string | null;
  next_hearing_date?: string | null;
  filing_date?: string | null;
  registration_number?: string | null;
  petitioners: string[];
  respondents: string[];
  judges: string[];
}

export interface LegalMatterImportRefreshStatus {
  status: 'refreshing' | 'observed_case_detail' | 'refresh_timeout' | 'not_found_after_refresh' | 'provider_unavailable';
  cnr_number: string;
  provider: string;
  message: string;
  checked_at: string;
  retry_after_seconds: number;
  max_wait_seconds: number;
  refresh_snapshot_id?: string | null;
  candidate?: LegalMatterImportCandidate | null;
  warnings: LegalProviderWarning[];
}

export type LegalMatterImportPreviewResult = LegalMatterImportPreview | LegalMatterImportRefreshStatus;

export interface LegalMatterPendingImportRefreshState {
  cnr_number: string;
  refresh_snapshot_id: string;
  refresh_status: LegalMatterImportRefreshStatus;
  started_at: number;
  updated_at: number;
  retry_after_seconds: number;
  elapsed_seconds: number;
  representation_selection?: LegalMatterRepresentationSelectionPayload | null;
}

export interface LegalMatterImportConfirm {
  matter_id: string;
  snapshot_id: string;
  matter: LegalMatter;
  created_new_matter: boolean;
  timeline_count: number;
  obligation_count: number;
  change_signal_count: number;
}

export interface LegalMatterSourceSnapshot {
  provider_label: string;
  source_check_label: string;
  expires_at?: string | null;
  warnings: LegalMatterSourceSnapshotWarning[];
  display_summary: LegalMatterSourceSnapshotDisplaySummary;
  orders: LegalMatterSourceSnapshotOrder[];
}

export interface LegalMatterSourceSnapshotDisplaySummary {
  title?: string | null;
  court_name?: string | null;
  case_status?: string | null;
  parties_line?: string | null;
  petitioners?: string[];
  respondents?: string[];
  cnr_number?: string | null;
  case_number?: string | null;
  filing_date?: string | null;
  next_date?: string | null;
  limitation_date?: string | null;
  timeline_count: number;
  order_count: number;
  obligation_count: number;
  change_signal_count: number;
  trust_state?: string | null;
}

export interface LegalMatterSourceSnapshotOrder {
  order_id?: string | null;
  order_date?: string | null;
  title?: string | null;
  filename?: string | null;
  order_url?: string | null;
  pdf_status?: string | null;
  document_id?: string | null;
  text_available: boolean;
  markdown_available: boolean;
  warning_count: number;
}

export interface LegalReadinessSource {
  source_ref: string;
  source_type: LegalReadinessSourceType;
  provider: 'ecourts_india' | 'indian_kanoon' | 'ominsights';
  title: string;
  document_id?: string | null;
  snapshot_id?: string | null;
  retained_until?: string | null;
  excerpt?: string | null;
}

export interface LegalReadinessSection {
  section_key: string;
  title: string;
  content: string;
  items: Record<string, unknown>[];
  source_refs: string[];
  trust_state: LegalTrustState;
  review_state?: 'ai_suggested' | 'confirmed' | 'user_modified' | 'dismissed';
  provenance?: Record<string, unknown> | null;
  warnings: string[];
}

export interface LegalReadinessPacket {
  packet_id: string;
  business_id: string;
  matter_id: string;
  generated_at: string;
  generated_by: string;
  status: 'completed' | 'partial' | 'failed';
  sections: LegalReadinessSection[];
  source_list: LegalReadinessSource[];
  source_map: LegalReadinessSource[];
  warnings: string[];
  staleness_warnings: string[];
  linked_document_ids: string[];
  timeline_event_ids: string[];
  obligation_ids: string[];
  change_signal_ids: string[];
  ai_sections: 'not_included' | 'included' | 'degraded';
  step_trace?: Record<string, unknown>[];
  degradation_level?: 'none' | 'partial' | 'full';
  degraded_sections?: string[];
  degraded_reason?: string | null;
  ai_sections_included?: boolean;
  model_metadata: Record<string, unknown>;
  coverage_summary?: string | null;
  source_coverage?: Record<string, unknown>;
  missed_important_feedback?: Record<string, unknown>;
  latency_ms: number;
  created_at: string;
}

export interface LegalMatterListResponse {
  matters: LegalMatter[];
  total: number;
  page: number;
  page_size: number;
}

export type LegalMatterListDateFilter = 'today' | 'week' | 'this_month' | 'next_month';

export interface LegalMatterListParams {
  status?: LegalMatterStatus;
  q?: string;
  date?: LegalMatterListDateFilter;
  page?: number;
  page_size?: number;
}

export interface LegalMatterFormPayload {
  title: string;
  matter_type: LegalMatterType;
  status: LegalMatterStatus;
  court_type: LegalCourtType;
  court_name: string;
  case_type?: string | null;
  case_number?: string | null;
  cnr_number?: string | null;
  filing_number?: string | null;
  client_name: string;
  client_role: LegalClientRole;
  opponent_name?: string | null;
  petitioners?: string[];
  respondents?: string[];
  next_date?: string | null;
  limitation_date?: string | null;
  filing_date?: string | null;
  linked_project_id?: string | null;
  linked_document_ids?: string[];
  linked_document_links?: LegalMatterDocumentLink[];
  practice_area?: string | null;
  notes?: string | null;
  tags: string[];
}

export type CreateLegalMatterPayload = LegalMatterFormPayload;
export type UpdateLegalMatterPayload = Partial<LegalMatterFormPayload>;

export interface ImportLegalMatterPreviewPayload {
  cnr_number: string;
}

export interface ConfirmLegalMatterImportPayload {
  snapshot_id: string;
  representation: LegalMatterRepresentationSelectionPayload;
}

export interface ReviewLegalObligationPayload {
  decision?: LegalObligationReviewDecision;
  review_status?: LegalObligationReviewDecision;
  description?: string;
  review_note?: string;
}

export interface ReviewLegalChangeSignalPayload {
  reviewed: boolean;
  review_note?: string;
}

export interface LinkLegalMatterDocumentsPayload {
  linked_document_ids: string[];
  linked_documents?: LegalMatterDocumentLink[];
}

export interface LinkLegalTimelineDocumentPayload {
  document_id: string;
  role?: LegalMatterDocumentRole;
}

export interface LinkLegalObligationProofDocumentsPayload {
  proof_document_ids: string[];
}

export interface LogLegalHearingOutcomePayload {
  event_id?: string | null;
  client_request_id?: string | null;
  hearing_date: string;
  outcome: string;
  next_date?: string | null;
  directions: string[];
  document_ids?: string[];
}

export interface LegalHearingOutcomeResult {
  matter: LegalMatter;
  timeline_event: LegalTimelineEvent;
  obligation_candidates: LegalObligation[];
}

export const DOCUMENT_ROLE_OPTIONS: readonly SelectOption<LegalMatterDocumentRole>[] = [
  { value: 'pleading', label: 'Pleading' },
  { value: 'order', label: 'Order' },
  { value: 'evidence', label: 'Evidence' },
  { value: 'correspondence', label: 'Correspondence' },
  { value: 'note', label: 'Note' },
  { value: 'other', label: 'Other' },
];

export const MATTER_TYPE_OPTIONS: readonly SelectOption<LegalMatterType>[] = [
  { value: 'litigation', label: 'Litigation' },
  { value: 'advisory', label: 'Advisory' },
  { value: 'transactional', label: 'Transactional' },
  { value: 'arbitration', label: 'Arbitration' },
];

export const MATTER_STATUS_OPTIONS: readonly SelectOption<LegalMatterStatus>[] = [
  { value: 'active', label: 'Active' },
  { value: 'stayed', label: 'Stayed' },
  { value: 'disposed', label: 'Disposed' },
];

export const COURT_TYPE_OPTIONS: readonly SelectOption<LegalCourtType>[] = [
  { value: 'supreme_court', label: 'Supreme Court' },
  { value: 'high_court', label: 'High Court' },
  { value: 'district_court', label: 'District Court' },
  { value: 'tribunal', label: 'Tribunal' },
  { value: 'consumer_forum', label: 'Consumer Forum' },
  { value: 'nclt', label: 'NCLT' },
  { value: 'arbitration', label: 'Arbitration' },
  { value: 'other', label: 'Other' },
];

export const CLIENT_ROLE_OPTIONS: readonly SelectOption<LegalClientRole>[] = [
  { value: 'petitioner', label: 'Petitioner' },
  { value: 'respondent', label: 'Respondent' },
  { value: 'applicant', label: 'Applicant' },
  { value: 'complainant', label: 'Complainant' },
  { value: 'accused', label: 'Accused' },
  { value: 'appellant', label: 'Appellant' },
  { value: 'defendant', label: 'Defendant' },
  { value: 'claimant', label: 'Claimant' },
  { value: 'other', label: 'Other' },
];

export function labelForOption<T extends string>(options: readonly SelectOption<T>[], value: T | string | null | undefined): string {
  return options.find(option => option.value === value)?.label ?? '';
}

export function isLegalMatterImportPreview(
  result: LegalMatterImportPreviewResult
): result is LegalMatterImportPreview {
  return result.status === 'ready';
}
