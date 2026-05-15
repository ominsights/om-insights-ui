/**
 * Typed Knowledge Base contracts for workspace-owned entries, create/update
 * payloads, list filters, and paginated Business Service responses.
 */
export type KBEntryScope = 'business' | 'domain' | 'project' | 'document';

export interface KBEntry {
  entry_id: string;
  business_id: string;
  
  entry_type: string; // 'drafting_instructions', 'style_guide', 'template', 'firm_preference', 'exemplar'
  title: string;
  description: string;
  
  scope: KBEntryScope;
  scope_ref?: string;
  
  content_preview: string;
  content?: string; // Only included in detailed view
  content_format: string;
  token_count: number;
  
  priority: number;
  is_active: boolean;
  auto_apply: boolean;
  applicable_tools: string[];
  
  tags: string[];
  source_filename?: string;
  version: number;
  
  usage_count: number;
  last_used_at?: string;
  
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface CreateKBEntryRequest {
  entry_type: string;
  title: string;
  description?: string;
  content: string;
  content_format?: string;
  
  priority?: number;
  auto_apply?: boolean;
  applicable_tools?: string[];
  
  scope?: KBEntryScope;
  scope_ref?: string;
  tags?: string[];
  source_filename?: string;
}

export interface UpdateKBEntryRequest {
  title?: string;
  description?: string;
  content?: string;
  content_format?: string;
  
  priority?: number;
  auto_apply?: boolean;
  applicable_tools?: string[];
  
  scope?: KBEntryScope;
  scope_ref?: string;
  tags?: string[];
}

export interface KBStats {
  total_entries: number;
  active_entries: number;
  total_tokens: number;
  total_usage: number;
  by_type: Record<string, number>;
  by_scope: Record<string, number>;
}

export interface StyleExtractionRequest {
  document_text: string;
  document_title?: string;
}

export interface StyleExtractionEntry {
  entry_type: string;
  title: string;
  content: string;
}

export interface StyleExtractionResult {
  entries: StyleExtractionEntry[];
}
