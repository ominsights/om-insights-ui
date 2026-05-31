import { KBEntry, PaginatedResponse } from '../../../../src/app/core/models';

export function kbEntry(overrides: Partial<KBEntry> = {}): KBEntry {
  return {
    entry_id: 'kb_1',
    business_id: 'business_1',
    entry_type: 'guidance',
    title: 'Drafting guidance',
    description: '',
    scope: 'business',
    content_preview: 'Use concise language',
    content_format: 'text',
    token_count: 10,
    priority: 0,
    is_active: true,
    auto_apply: false,
    applicable_tools: [],
    tags: [],
    version: 1,
    usage_count: 0,
    created_at: '2026-05-30T10:00:00Z',
    updated_at: '2026-05-30T10:00:00Z',
    created_by: 'user_1',
    ...overrides,
  };
}

export function paginatedKb(entries: KBEntry[] = [kbEntry()]): PaginatedResponse<KBEntry> {
  return {
    items: entries,
    total: entries.length,
    page: 1,
    page_size: 20,
  };
}
