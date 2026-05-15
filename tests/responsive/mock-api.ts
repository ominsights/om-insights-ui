import fs from 'node:fs';
import path from 'node:path';
import type { Page, Route } from '@playwright/test';
import type { AuthContextKey, ResponsiveRouteCase, RouteState } from './types';

const DATA_PATH = path.resolve(process.cwd(), 'tests/responsive/fixtures/mock-data.json');

interface MockData {
  business: any;
  documents: string[];
  kbTitles: string[];
  toolNames: string[];
  longAnswer: string;
}

function loadData(): MockData {
  return JSON.parse(fs.readFileSync(DATA_PATH, 'utf8')) as MockData;
}

function ok(data: unknown, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { success: true, data, ...extra };
}

function userFor(authContext: AuthContextKey): any {
  if (authContext === 'admin') {
    return {
      id: 'user_admin_001',
      email: 'admin.responsive@example.test',
      name: 'Responsive Admin',
      role: 'admin',
      is_verified: true,
      created_at: '2026-01-01T00:00:00Z',
    };
  }

  return {
    id: authContext === 'owner-without-business' ? 'user_owner_no_business_001' : 'user_owner_001',
    email: authContext === 'owner-without-business' ? 'owner.no.business@example.test' : 'owner.responsive@example.test',
    name: authContext === 'owner-without-business' ? 'Owner Without Business' : 'Responsive Owner With An Intentionally Long Display Name',
    role: 'business_owner',
    business_id: authContext === 'owner-without-business' ? undefined : 'biz_demo_001',
    is_verified: true,
    created_at: '2026-01-01T00:00:00Z',
  };
}

function documents(data: MockData, state: RouteState): any[] {
  if (state === 'empty') return [];
  return data.documents.map((filename, index) => ({
    document_id: `doc_${String(index + 1).padStart(3, '0')}`,
    id: `doc_${String(index + 1).padStart(3, '0')}`,
    filename,
    name: filename,
    mime_type: filename.endsWith('.xlsx') ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf',
    size_bytes: 140000 + index * 31250,
    size: 140000 + index * 31250,
    url: `https://example.test/documents/${index + 1}`,
    status: 'processed',
    created_at: `2026-04-${String((index % 25) + 1).padStart(2, '0')}T09:00:00Z`,
    uploadedAt: `2026-04-${String((index % 25) + 1).padStart(2, '0')}T09:00:00Z`,
  }));
}

function projects(data: MockData, state: RouteState): any[] {
  if (state === 'empty') return [];
  const docs = documents(data, state);
  return [
    {
      id: 'project_default',
      name: 'Default Workspace With Long Project Name',
      description: 'Synthetic project containing dense documents for responsive validation.',
      tags: ['default', 'dense-data', 'long-chip-name-for-wrapping'],
      is_default: true,
      updated_at: '2026-04-29T10:00:00Z',
      documents: docs.slice(0, 8),
    },
    {
      id: 'project_strategy',
      name: 'Strategic Review And Operating Model Redesign',
      description: 'A second project used to verify multiple cards and long labels.',
      tags: ['strategy', 'review', 'multi-document'],
      is_default: false,
      updated_at: '2026-04-27T10:00:00Z',
      documents: docs.slice(8, 16),
    },
    {
      id: 'project_archive',
      name: 'Archived Reference Material',
      description: 'Archive project for edge-case document names.',
      tags: ['archive'],
      is_default: false,
      updated_at: '2026-04-25T10:00:00Z',
      documents: docs.slice(16),
    },
  ];
}

function legalMatters(state: RouteState): any[] {
  if (state === 'empty') return [];
  return [
    {
      matter_id: 'matter_alpha',
      business_id: 'biz_demo_001',
      title: 'Alpha Recovery Matter',
      matter_type: 'litigation',
      status: 'active',
      court_type: 'district_court',
      court_name: 'Bengaluru City Civil Court',
      case_number: 'OS 142/2026',
      cnr_number: 'KABC010012342026',
      current_purpose: 'Orders',
      client_name: 'Alpha Client',
      client_role: 'petitioner',
      opponent_name: 'Beta Respondent',
      petitioners: ['Alpha Client'],
      respondents: ['Beta Respondent'],
      next_date: '2026-05-14',
      linked_document_ids: ['doc_001', 'doc_002'],
      linked_document_links: [],
      tags: ['civil'],
      unreviewed_change_signal_count: 1,
      is_active: true,
      created_at: '2026-04-20T10:00:00Z',
      updated_at: '2026-05-01T10:00:00Z',
    },
    {
      matter_id: 'matter_bravo',
      business_id: 'biz_demo_001',
      title: 'Bravo Injunction Matter',
      matter_type: 'litigation',
      status: 'active',
      court_type: 'high_court',
      court_name: 'Karnataka High Court',
      case_number: 'WP 982/2026',
      cnr_number: 'KAHC010098762026',
      current_purpose: 'Arguments',
      client_name: 'Bravo Client',
      client_role: 'respondent',
      opponent_name: 'Delta Petitioner',
      petitioners: ['Delta Petitioner'],
      respondents: ['Bravo Client'],
      next_date: '2026-05-18',
      linked_document_ids: ['doc_003'],
      linked_document_links: [],
      tags: ['writ'],
      unreviewed_change_signal_count: 0,
      is_active: true,
      created_at: '2026-04-21T10:00:00Z',
      updated_at: '2026-05-02T10:00:00Z',
    },
  ];
}

function businessForRoute(data: MockData, routeCase: ResponsiveRouteCase): MockData['business'] {
  if (!routeCase.slug.startsWith('legal_')) {
    return data.business;
  }
  return {
    ...data.business,
    business_name: 'Responsive Legal Chambers With Very Long Practice Name',
    domain: 'legal',
    subdomain: 'law_firm',
  };
}

function legalDashboardSummary(state: RouteState): Record<string, unknown> {
  const matters = legalMatters(state);
  const today = matters.filter(matter => matter.next_date === '2026-05-14');
  const thisWeek = matters.filter(matter => matter.next_date && matter.next_date <= '2026-05-21');
  return {
    as_of: '2026-05-14T10:00:00Z',
    matter_count: matters.length,
    summarized_matter_count: matters.length,
    active_matter_count: matters.length,
    disposed_needing_action_count: 0,
    today,
    this_week: thisWeek,
    overdue_obligations: [],
    unreviewed_obligations: [],
    court_updates: today,
    overdue_obligation_count: 0,
    unreviewed_count: 0,
    court_updates_count: today.length,
    coverage_gaps: {
      matters_without_order_pdf: 1,
      linked_order_pdfs: 1,
      processed_order_pdfs: 1,
      unprocessed_order_pdfs: 0,
      obligations_without_proof: 0,
    },
    last_activity_at: '2026-05-14T09:30:00Z',
  };
}

function kbEntries(data: MockData, state: RouteState): any[] {
  if (state === 'empty') return [];
  return data.kbTitles.map((title, index) => ({
    entry_id: `kb_${String(index + 1).padStart(3, '0')}`,
    business_id: 'biz_demo_001',
    entry_type: ['policy', 'style_guide', 'terminology', 'checklist'][index % 4],
    title,
    description: 'Synthetic knowledge entry for layout verification.',
    scope: 'business',
    content_preview: 'Use clear structure, evidence, concise language, and durable assumptions.',
    content: 'Use clear structure, evidence, concise language, and durable assumptions.',
    content_format: 'markdown',
    token_count: 120 + index * 15,
    priority: index % 5,
    is_active: true,
    auto_apply: index % 2 === 0,
    applicable_tools: ['document_evidence_synthesizer', 'decision_memo_generator'],
    tags: ['responsive', 'synthetic', `long-chip-${index + 1}`],
    version: 1,
    usage_count: index * 3,
    created_at: '2026-04-01T00:00:00Z',
    updated_at: '2026-04-20T00:00:00Z',
    created_by: 'user_owner_001',
  }));
}

function tools(data: MockData, state: RouteState): any[] {
  if (state === 'empty') return [];
  return data.toolNames.map((name, index) => ({
    tool_id: `tool_${String(index + 1).padStart(3, '0')}`,
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
    description: 'Synthetic tool description that validates wrapping, tags, and grid density across viewports.',
    short_description: 'Synthetic responsive verification tool.',
    category: ['analysis', 'generation', 'search', 'lookup'][index % 4],
    tier: index % 3 === 0 ? 'pro' : 'free',
    icon: 'sparkles',
    is_featured: index < 3,
    requires_document: index === 0,
    available: true,
    enabled: true,
    tags: ['responsive', 'synthetic', `tag-${index + 1}`],
    source: index > 7 ? 'custom' : 'system',
  }));
}

function sessions(data: MockData, state: RouteState): any[] {
  if (state === 'empty') return [];
  return Array.from({ length: 10 }, (_, index) => ({
    id: `session_20260501_${index + 1}`,
    session_id: `session_20260501_${index + 1}`,
    title: index === 0 ? 'Long chat title used to validate sidebar truncation and wrapping behavior' : `Responsive chat ${index + 1}`,
    messages: [],
    turn_count: index + 3,
    created_at: '2026-04-01T00:00:00Z',
    updated_at: `2026-04-${String(index + 1).padStart(2, '0')}T12:00:00Z`,
  }));
}

function adminBusinesses(data: MockData): any[] {
  return Array.from({ length: 12 }, (_, index) => ({
    business_id: `biz_admin_${String(index + 1).padStart(3, '0')}`,
    business_name: index === 0 ? data.business.business_name : `Synthetic Business ${index + 1}`,
    owner_name: `Owner ${index + 1}`,
    domain: 'consulting',
    subdomain: 'management',
    status: index % 4 === 0 ? 'draft' : 'active',
    plan: index % 3 === 0 ? 'pro' : 'free',
    is_active: index % 4 !== 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-04-01T00:00:00Z',
    location: { city: 'Bengaluru', area: 'Central' },
    contact: { phone: '+919876543210' },
    tool_config: { custom_tools: [], disabled_tools: [] },
  }));
}

function queryResponse(data: MockData): any {
  return {
    success: true,
    data: {
      schema_version: 'query_response.v1',
      request_id: 'req_responsive_mock',
      trace_id: 'trace_responsive_mock',
      response: data.longAnswer,
      response_mode: 'detailed',
      tools_used: ['document_evidence_synthesizer'],
      sources: [
        { kind: 'document', source_id: 'doc_001', label: data.documents[0], tool: 'document_search', relevance: 0.92 },
        { kind: 'document', source_id: 'doc_002', label: data.documents[1], tool: 'document_search', relevance: 0.87 },
      ],
      token_usage: { pass1_input: 1840, pass1_output: 420, pass2_input: 960, pass2_output: 680, total: 3900 },
      cache: { hit: false, tier: null },
      execution_warnings: [],
      structured_data: null,
      context_strategy: {
        schema_version: 'context_strategy.v1',
        query_type: 'analytical',
        layout_hint: 'evidence_first',
        needs_cross_session: true,
        is_document_scoped: false,
        candidate_kb_needed: true,
        planned: {},
        actual: { kb_entries_loaded: 4, evidence_tokens_used: 1200, history_tokens_used: 400, tool_calls_count: 1 },
      },
    },
  };
}

async function respond(route: Route, status: number, body: unknown): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

export async function installMockApi(page: Page, routeCase: ResponsiveRouteCase, state: RouteState, warnUnmatched: boolean): Promise<void> {
  const data = loadData();
  const business = businessForRoute(data, routeCase);

  await page.route('**/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname.replace(/^\/v1/, '');
    const method = request.method();

    if (state === 'error' && !pathname.startsWith('/auth')) {
      await respond(route, 500, { success: false, message: `Synthetic error for ${routeCase.slug}` });
      return;
    }

    if (pathname === '/auth/me') {
      await respond(route, 200, ok({ user: userFor(routeCase.authContext), business }));
      return;
    }

    if (method === 'POST' && pathname === '/auth/login') {
      await respond(route, 200, ok({
        user: userFor('owner-with-business'),
        access_token: 'mock-access-token-user_owner_001',
        refresh_token: 'mock-refresh-token-user_owner_001',
      }));
      return;
    }

    if (pathname === '/businesses/me') {
      await respond(route, 200, ok({ business }));
      return;
    }

    if (pathname === '/businesses/me/storage') {
      await respond(route, 200, ok({ storage_used_bytes: 8_450_000, documents_count: documents(data, state).length }));
      return;
    }

    if (pathname === '/businesses/me/projects/with-documents') {
      await respond(route, 200, ok(projects(data, state)));
      return;
    }

    if (pathname === '/businesses/me/verticals/legal/matters') {
      const matters = legalMatters(state);
      await respond(route, 200, ok({ matters, total: matters.length, page: 1, page_size: 25 }));
      return;
    }

    if (pathname === '/businesses/me/verticals/legal/dashboard-summary') {
      await respond(route, 200, ok({ summary: legalDashboardSummary(state) }));
      return;
    }

    if (pathname === '/businesses/me/documents') {
      const docs = documents(data, state);
      await respond(route, 200, ok({ documents: docs, total: docs.length, page: 1, page_size: 100 }));
      return;
    }

    if (pathname === '/businesses/me/documents/search') {
      const docs = documents(data, state);
      await respond(route, 200, ok({ results: docs, total: docs.length, query: url.searchParams.get('q') ?? '' }));
      return;
    }

    if (/^\/businesses\/me\/documents\/[^/]+\/parsed$/.test(pathname)) {
      await respond(route, 200, ok({ content: data.longAnswer }));
      return;
    }

    if (pathname === '/businesses/me/analytics') {
      await respond(route, 200, ok({
        period: { start_date: '2026-04-01', end_date: '2026-05-01' },
        summary: { total_conversations: 42, total_messages: 188, unique_customers: 19, avg_response_time_ms: 880, satisfaction_score: 4.6 },
        daily_stats: [],
        top_questions: [],
        channel_breakdown: { web: 42 },
      }));
      return;
    }

    if (pathname === '/businesses/me/tool-catalog') {
      const catalog = tools(data, state).filter((tool) => tool.source !== 'custom');
      await respond(route, 200, { success: true, tools: catalog, business_tier: 'pro', business_domain: 'consulting', total_available: catalog.length, total_locked: 0 });
      return;
    }

    if (pathname === '/businesses/me/custom-tools') {
      const custom = tools(data, state).filter((tool) => tool.source === 'custom');
      await respond(route, 200, { success: true, data: custom, total: custom.length, limit: 5, remaining: 3, authoring_enabled: true, business_tier: 'pro' });
      return;
    }

    if (pathname === '/businesses/tool-categories') {
      await respond(route, 200, ok(['analysis', 'generation', 'search', 'lookup']));
      return;
    }

    if (pathname === '/businesses/me/knowledge-base') {
      const entries = kbEntries(data, state);
      await respond(route, 200, ok({ items: entries, total: entries.length, page: 1, page_size: 50, total_pages: 1 }));
      return;
    }

    if (pathname === '/businesses/me/knowledge-base/stats') {
      const entries = kbEntries(data, state);
      await respond(route, 200, ok({ total_entries: entries.length, active_entries: entries.length, total_tokens: 4400, total_usage: 91, by_type: {}, by_scope: { business: entries.length } }));
      return;
    }

    if (pathname === '/sessions') {
      const list = sessions(data, state);
      await respond(route, 200, { success: true, sessions: list, total: list.length });
      return;
    }

    if (/^\/sessions\/[^/]+$/.test(pathname)) {
      await respond(route, 200, { success: true, session: sessions(data, state)[0] ?? null });
      return;
    }

    if (/^\/query\/session\/[^/]+\/summary$/.test(pathname)) {
      await respond(route, 200, ok({ has_summary: true, summary: 'Synthetic session summary with enough turns for responsive verification.', turn_count: 5, threshold: 3 }));
      return;
    }

    if (pathname === '/query') {
      await respond(route, 200, queryResponse(data));
      return;
    }

    if (pathname === '/admin/businesses') {
      const items = adminBusinesses(data);
      await respond(route, 200, ok({ items, total: items.length, page: 1, page_size: 20, total_pages: 1 }));
      return;
    }

    if (/^\/admin\/businesses\/[^/]+/.test(pathname)) {
      await respond(route, 200, ok({ business: adminBusinesses(data)[0], tools: tools(data, state) }));
      return;
    }

    const message = `Unmatched mock API request: ${method} ${pathname} for ${routeCase.slug}`;
    if (warnUnmatched) {
      console.warn(message);
      await respond(route, 200, ok({}));
      return;
    }

    await respond(route, 500, { success: false, message });
  });
}
