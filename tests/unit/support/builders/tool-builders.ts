import { CustomToolDraft, Tool, ToolCatalogResponse } from '../../../../src/app/core/models/tool.model';

export function tool(overrides: Partial<Tool> = {}): Tool {
  return {
    tool_id: 'tool_1',
    name: 'Document Search',
    slug: 'document_search',
    description: 'Search documents',
    short_description: 'Search',
    category: 'retrieval',
    tier: 'free',
    icon: 'Search',
    is_featured: false,
    available: true,
    tags: [],
    source: 'system',
    side_effect: 'read',
    ...overrides,
  };
}

export function toolCatalogResponse(tools: Tool[] = [tool()]): ToolCatalogResponse {
  return {
    success: true,
    tools,
    business_tier: 'free',
    business_domain: 'legal',
    total_available: tools.filter(item => item.available).length,
    total_locked: tools.filter(item => !item.available).length,
  };
}

export function customToolDraft(overrides: Partial<CustomToolDraft> = {}): CustomToolDraft {
  return {
    draft_id: 'draft_1',
    business_id: 'business_1',
    owner_user_id: 'user_1',
    source_tool_id: null,
    published_tool_id: null,
    payload: {},
    status: 'draft',
    validation: null,
    created_at: '2026-05-30T10:00:00Z',
    updated_at: '2026-05-30T10:00:00Z',
    ...overrides,
  } as CustomToolDraft;
}
