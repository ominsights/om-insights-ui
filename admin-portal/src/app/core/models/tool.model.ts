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
export type ToolCategory = 'search' | 'analysis' | 'info' | 'generation';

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
  tags: string[];
}

export interface ToolDetails extends Tool {
  input_schema: Record<string, unknown>;
  output_schema: Record<string, unknown>;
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

export interface QueryRequest {
  business_id: string;
  session_id: string;
  query: string;
  tools?: string[];
}

export interface QueryResponse {
  success: boolean;
  response: string;
  tools_used: string[];
  sources: unknown[];
  route: string;
  latency_ms: number;
}

// ============================================================================
// Helper Functions
// ============================================================================

export function getToolCategoryIcon(category: ToolCategory): string {
  const icons: Record<ToolCategory, string> = {
    search: '🔍',
    analysis: '📊',
    info: 'ℹ️',
    generation: '✨'
  };
  return icons[category] || '🔧';
}

export function getToolCategoryLabel(category: ToolCategory): string {
  const labels: Record<ToolCategory, string> = {
    search: 'Search',
    analysis: 'Analysis',
    info: 'Information',
    generation: 'Generation'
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
