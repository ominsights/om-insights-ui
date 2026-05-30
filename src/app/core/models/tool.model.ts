/**
 * Tool Models
 * Types for tool catalog and tool requests
 * 
 * Design: Business-oriented naming (no "pivot" references)
 */

// ============================================================================
// Tool Catalog Types
// ============================================================================

export type ToolTier = 'free' | 'pro' | 'enterprise';
export type ToolCategory = 'search' | 'retrieval' | 'analysis' | 'research' | 'extraction' | 'info' | 'generation' | 'lookup';
export type OutputFormatHint = 'auto' | 'structured_report' | 'bullet_points' | 'table' | 'narrative';
export type ToolContractRole = 'consumer' | 'producer';
export type ToolSelectionVisibility = 'auto_selectable' | 'query_scoped' | 'explicit_only' | 'hidden';
export type ToolSideEffect = 'none' | 'read' | 'write' | 'external_read' | 'external_write';

export interface Tool {
  tool_id: string;
  name: string;
  slug: string;
  description: string;
  short_description: string;
  category: ToolCategory;
  tier: ToolTier;
  icon: string;
  is_featured: boolean;
  available: boolean;
  enabled?: boolean;
  disabled_by_plan?: boolean;
  tags: string[];
  source?: 'system' | 'custom';
  requires_document?: boolean;
  contract_role?: ToolContractRole;
  selection_visibility?: ToolSelectionVisibility;
  side_effect?: ToolSideEffect;
  implementation_type?: 'native' | 'template' | 'composite' | 'external';
}

export interface CreateCustomToolInput {
  name: string;
  description: string;
  short_description: string;
  category: ToolCategory;
  tags?: string[];
  icon?: string;
  usage_examples: string[];
  selection_hint: string;
  user_instruction: string;
  similar_tools_note?: string;
  output_format_hint?: OutputFormatHint;
  success_criteria: string;
  use_document_context?: boolean;
  system_prompt?: string;
  model?: string;
  temperature?: number;
  max_tokens?: number;
}

export interface UpdateCustomToolInput extends Partial<CreateCustomToolInput> {}

export interface ToolDetails extends Tool {
  input_schema: Record<string, unknown>;
  output_schema?: Record<string, unknown>;
  input_contract?: Record<string, unknown>;
  requires?: string[];
  provides?: string[];
  output_artifacts?: Record<string, unknown>;
  timeout_class?: string;
  side_effect?: 'none' | 'read' | 'write' | 'external_read' | 'external_write';
  implementation_type?: 'native' | 'template' | 'composite' | 'external';
  implementation?: Record<string, unknown>;
  selection_hint?: string;
  user_instruction?: string;
  use_document_context?: boolean;
  output_format_hint?: OutputFormatHint;
  success_criteria?: string;
  similar_tools_note?: string;
  analytics: {
    total_executions: number;
    success_rate: number;
    avg_latency_ms: number;
  };
}

export interface ToolCatalogResponse {
  success: boolean;
  tools: Tool[];
  business_tier: string;
  business_domain: string;
  total_available: number;
  total_locked: number;
}

export interface ToolDetailsResponse {
  success: boolean;
  tool: ToolDetails;
}

export interface CustomToolsResponse {
  success: boolean;
  data: Tool[];
  total: number;
  limit?: number | null;
  remaining?: number | null;
  authoring_enabled?: boolean;
  business_tier?: ToolTier | string;
}

export interface ValidationIssue {
  field: string;
  code: string;
  message: string;
}

export interface CustomToolValidationResult {
  ready_to_publish: boolean;
  score: number;
  blocking_issues: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface CustomToolDraft {
  draft_id: string;
  business_id: string;
  user_id: string;
  payload: Partial<CreateCustomToolInput>;
  validation: CustomToolValidationResult;
  status: 'draft' | 'published';
  source_tool_id?: string | null;
  published_tool_id?: string | null;
  created_at: string;
  updated_at: string;
  published_at?: string | null;
}

export interface CustomToolDraftsResponse {
  success: boolean;
  data: CustomToolDraft[];
  total: number;
}

export interface CustomToolDraftResponse {
  success: boolean;
  message?: string;
  data: CustomToolDraft;
}

export interface CustomToolDraftValidationResponse {
  success: boolean;
  data: CustomToolValidationResult;
}

export interface PublishCustomToolDraftResponse {
  success: boolean;
  message: string;
  data: Tool;
}

// ============================================================================
// Tool Request Types
// ============================================================================

export type ToolRequestStatus = 'pending' | 'reviewing' | 'approved' | 'rejected' | 'implemented';
export type ToolRequestFrequency = 'daily' | 'weekly' | 'monthly' | 'occasionally';

export interface ToolRequest {
  request_id: string;
  business_id: string;
  request_text: string;
  use_case?: string;
  frequency?: ToolRequestFrequency;
  current_workaround?: string;
  status: ToolRequestStatus;
  upvotes: number;
  has_upvoted: boolean;
  created_at: string;
  implemented_tool_id?: string;
}

export interface CreateToolRequestInput {
  request_text: string;
  use_case?: string;
  frequency?: ToolRequestFrequency;
  current_workaround?: string;
}

export interface ToolRequestListResponse {
  success: boolean;
  requests: ToolRequest[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ToolRequestResponse {
  success: boolean;
  message: string;
  data: ToolRequest;
}

export interface UpvoteResponse {
  success: boolean;
  message: string;
  data: {
    request_id: string;
    upvotes: number;
    has_upvoted: boolean;
  };
}

// ============================================================================
// Query Types (for Context Engine)
// ============================================================================

export type ResponseMode = 'auto' | 'summary' | 'tabular' | 'detailed' | 'raw_json';
export type DataType = 'general' | 'sales' | 'inventory' | 'marketing' | 'customer' | 'finance';
export type ContextQueryType = 'factual' | 'analytical' | 'comparative' | 'generative' | 'follow_up' | 'unknown';
export type ContextLayoutHint = 'standard' | 'evidence_first' | 'brief_plus_evidence' | 'minimal';

export interface QueryRecordScope {
  kind: string;
  id: string;
  domain?: string | null;
}

export type AskAiSelectedContextAction = 'add' | 'remove' | 'replace' | 'clear';
export type AskAiSelectedContextMode = 'general' | 'workspace' | 'documents' | 'record';
export type AskAiSelectedContextOrigin =
  | 'ask_ai_picker'
  | 'document_chat'
  | 'record_route'
  | 'workspace_toggle'
  | 'retry';

export interface AskAiSelectedContextMutation {
  action: AskAiSelectedContextAction;
  mode?: AskAiSelectedContextMode;
  documents?: { ids: string[] };
  record?: QueryRecordScope;
  knowledge?: { entry_ids: string[] };
  origin?: AskAiSelectedContextOrigin;
  expected_scope_revision?: number;
}

export interface AskAiActiveContext {
  mode: AskAiSelectedContextMode;
  documents?: { ids?: string[]; labels?: string[] };
  record?: (QueryRecordScope & {
    label?: string | null;
    linked_document_count?: number;
    record_context_hash?: string | null;
    record_context_version?: string | null;
    record_context_revision?: number | null;
    record_context_cached_at?: number | null;
    record_context_source_types?: string[];
    record_document_ids?: string[];
  }) | null;
  knowledge?: { entry_ids?: string[]; labels?: string[] };
  origin?: string | null;
  revision?: number;
}

export interface QueryRequest {
  request_id: string;
  query: string;
  session_id?: string;
  client_session_id?: string;
  selected_context?: AskAiSelectedContextMutation;
  selected_tools?: string[];
  idempotency_key?: string;
  data_type?: DataType;
  response_mode?: ResponseMode;
  debug?: boolean;
}

export interface ContextStrategyActual {
  cross_session_loaded?: boolean;
  kb_entries_loaded?: number;
  evidence_tokens_used?: number;
  history_tokens_used?: number;
  kb_tokens_used?: number;
  summary_tokens_used?: number;
  resource_tokens_used?: number;
  total_context_tokens_used?: number;
  tool_results_truncated?: boolean;
  history_truncated?: boolean;
  summary_truncated?: boolean;
  cache_hit?: boolean;
  cache_tier?: string | null;
  tools_skipped?: boolean;
  tool_calls_count?: number;
  tool_result_count?: number;
  scope_mode?: 'general' | 'document' | 'record' | 'workspace_search' | 'empty_record' | 'continued' | string;
  scope_source?: string | null;
  answer_basis?: 'model' | 'selected_document' | 'selected_record_documents' | 'selected_record_context' | 'selected_record_mixed' | 'workspace_documents' | 'documents' | 'external_or_tool' | 'no_record_context' | string;
  record_scope_domain?: string | null;
  record_scope_kind?: string | null;
  record_scope_id?: string | null;
  record_context_source_count?: number;
  record_context_source_types?: string[];
  record_context_hash?: string | null;
  record_context_version?: string | null;
  record_context_source?: 'request_payload' | 'stored_session_scope' | 'hot_session_memory' | 'none' | string | null;
  record_context_memory_status?: 'stored' | 'hydrated' | 'miss' | 'stale_or_mismatch' | 'cleared' | 'disabled' | string | null;
  record_context_age_seconds?: number | null;
  document_count?: number;
  document_intent_without_scope?: boolean;
  workspace_search_intent?: boolean;
  broad_document_search_allowed?: boolean;
}

export interface ContextStrategy {
  schema_version: 'context_strategy.v1' | string;
  query_type: ContextQueryType;
  layout_hint: ContextLayoutHint;
  needs_cross_session: boolean;
  is_document_scoped: boolean;
  candidate_kb_needed: boolean;
  should_refine_with_llm?: boolean;
  planned: {
    evidence_budget_pct?: number;
    history_budget_pct?: number;
    kb_budget_pct?: number;
    [key: string]: unknown;
  };
  actual: ContextStrategyActual;
  reasons?: string[];
  refinement?: {
    original_query?: string | null;
    effective_query?: string | null;
    applied?: boolean;
    confidence?: number | null;
    intent?: string | null;
    reason?: string | null;
    rejected_reason?: string | null;
    [key: string]: unknown;
  };
}

export interface SourceRef {
  kind: 'document' | 'url' | 'record' | 'tool_result';
  source_id?: string | null;
  label: string;
  tool: string;
  locator?: string | null;
  relevance?: number | null;
}

export interface TokenUsageSummary {
  pass1_input: number;
  pass1_output: number;
  pass2_input: number;
  pass2_output: number;
  total: number;
}

export interface CacheMetadata {
  hit: boolean;
  tier?: string | null;
  check_time_ms?: number | null;
  service_time_ms?: number | null;
}

export interface QueryResponseData {
  schema_version?: string;
  request_id?: string;
  trace_id?: string;
  response: string;
  response_mode?: string;
  structured_data?: Record<string, unknown> | null;
  result_kind?: 'single_turn' | string;
  tools_used?: string[];
  sources?: SourceRef[];
  token_usage?: TokenUsageSummary;
  execution_warnings?: Record<string, unknown>[];
  cache?: CacheMetadata;
  debug_logs?: unknown[];
  context_strategy?: ContextStrategy;
  session_id?: string;
  active_context?: AskAiActiveContext;
  scope_revision?: number;
}

export interface QueryErrorContext {
  stage?: string;
  component?: string;
  location?: string;
  details?: string;
  [key: string]: unknown;
}

export interface QueryResponse {
  success: boolean;
  data: QueryResponseData;
  error?: string;
  trace_id?: string;
  error_context?: QueryErrorContext;
}

// ============================================================================
// Helper Functions
// ============================================================================

export function getToolCategoryIcon(category: ToolCategory): string {
  const icons: Record<ToolCategory, string> = {
    search: '🔍',
    retrieval: '📚',
    analysis: '📊',
    research: '🧭',
    extraction: '📎',
    info: 'ℹ️',
    generation: '✨',
    lookup: '📖'
  };
  return icons[category] || '🔧';
}

export function getToolCategoryLabel(category: ToolCategory): string {
  const labels: Record<ToolCategory, string> = {
    search: 'Search',
    retrieval: 'Retrieval',
    analysis: 'Analysis',
    research: 'Research',
    extraction: 'Extraction',
    info: 'Information',
    generation: 'Generation',
    lookup: 'Lookup'
  };
  return labels[category] || category;
}

export function getTierBadgeClass(tier: ToolTier): string {
  const classes: Record<ToolTier, string> = {
    free: 'bg-green-100 text-green-800',
    pro: 'bg-purple-100 text-purple-800',
    enterprise: 'bg-blue-100 text-blue-800'
  };
  return classes[tier] || 'bg-gray-100 text-gray-800';
}

export function getStatusBadgeClass(status: ToolRequestStatus): string {
  const classes: Record<ToolRequestStatus, string> = {
    pending: 'bg-yellow-100 text-yellow-800',
    reviewing: 'bg-blue-100 text-blue-800',
    approved: 'bg-green-100 text-green-800',
    rejected: 'bg-red-100 text-red-800',
    implemented: 'bg-purple-100 text-purple-800'
  };
  return classes[status] || 'bg-gray-100 text-gray-800';
}
