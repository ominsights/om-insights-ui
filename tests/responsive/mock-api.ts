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
      title: 'Ramisetty Srinivasa Rao v K.G.S. Rajalinga Chary',
      matter_type: 'litigation',
      status: 'active',
      court_type: 'district_court',
      court_name: 'I Additional Junior Civil Judge, Guntur',
      case_number: 'CC 438/2018',
      cnr_number: 'APGU020043812018',
      case_type: 'CC',
      case_type_full: 'Criminal Case',
      filing_number: 'Filing 438/2018',
      registration_number: 'CC 438/2018',
      filing_date: '2018-02-19',
      registration_date: '2018-03-01',
      first_hearing_date: '2018-04-12',
      last_hearing_date: '2026-05-14',
      client_name: 'Ramisetty Srinivasa Rao',
      client_role: 'complainant',
      opponent_name: 'K.G.S. Rajalinga Chary',
      petitioners: ['Ramisetty Srinivasa Rao'],
      respondents: ['K.G.S. Rajalinga Chary'],
      advocates: ['Adv. B. Prasad'],
      respondent_advocates: ['Adv. K. Srinivas'],
      judges: ['I Additional Junior Civil Judge, Guntur'],
      next_date: '2026-06-24',
      next_date_source: 'ecourts_india',
      import_snapshot_id: 'snapshot_alpha_import',
      last_refresh_snapshot_id: 'snapshot_alpha_refresh',
      last_synced_at: '2026-05-14T10:00:00Z',
      provider_data_modified_at: '2026-05-14T09:55:00Z',
      linked_document_ids: ['doc_001', 'doc_002'],
      linked_document_links: [],
      tags: ['ni-act', 'cross-examination'],
      unreviewed_change_signal_count: 1,
      pending_brief_update_source_count: 1,
      last_summary_enrichment_at: '2026-05-14T11:15:00Z',
      brief_source_status: 'brief_update_available',
      case_lifecycle: {
        state: 'active',
        disposition_kind: null,
        event_date: '2026-05-14',
        deadline_date: null,
        deadline_status: null,
        next_action: 'Confirm P.W.1 availability and keep demand notice proof ready for cross-examination.',
        urgency: 'soon',
        confidence: 'high',
        source_refs: ['event_alpha_latest'],
      },
      is_active: true,
      created_at: '2026-04-20T10:00:00Z',
      updated_at: '2026-05-14T10:00:00Z',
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
      pending_brief_update_source_count: 0,
      last_summary_enrichment_at: '2026-05-02T11:15:00Z',
      brief_source_status: 'clean',
      is_active: true,
      created_at: '2026-04-21T10:00:00Z',
      updated_at: '2026-05-02T10:00:00Z',
    },
  ];
}

function legalMatterIntelligence(matterId: string, state: RouteState): Record<string, unknown> | null {
  const matter = legalMatters(state).find(item => item.matter_id === matterId);
  if (!matter) return null;
  if (matterId === 'matter_bravo') {
    return {
      brief: null,
      status: {
        run_status: 'none',
        latest_summary_id: null,
        active_summary_id: null,
        failure_reason: null,
        updated_at: null,
      },
      refresh: {
        refresh_status: 'no_new_sources',
        latest_summary_id: null,
        summary_id: null,
        base_summary_id: null,
        source_delta_count: 0,
        source_change_types: [],
        can_refresh: false,
        refresh_mode: 'no_new_sources',
        brief_source_status: 'clean',
        source_delta_summary: {
          headline: 'Brief is current.',
          attention_level: 'none',
          primary_change_type: null,
          added_count: 0,
          removed_count: 0,
          content_changed_count: 0,
          context_changed_count: 0,
          processing_enriched_count: 0,
          quiet_count: 0,
          court_signal_count: 0,
        },
        court_signal_count: 0,
        highest_signal_severity: null,
        brief_update_source_count: 0,
        brief_update_score: 0,
        brief_update_reason_codes: [],
      },
    };
  }
  return {
    brief: {
      summary_id: 'summary_alpha_latest',
      matter_id: matterId,
      generated_at: '2026-05-14T11:15:00Z',
      generation_mode: 'enrichment',
      refresh_reason: 'court_snapshot_changed',
      one_line_takeaway: 'Section 138 complaint is in P.W.1 cross-examination. Demand notice proof and cheque liability documents drive the matter.',
      current_position: 'Cross-examination stage. Crl MP is pending for P.W.1 cross, accused await report, and the case remains active since 2018.',
      client_position: 'For the complainant, keep notice service, cheque return memo, and P.W.1 readiness tight before cross-examination starts.',
      case_overview: 'Cheque dishonour complaint under Section 138 NI Act before the Guntur trial court, with long pendency and current focus on complainant evidence. The checked court record does not decide the merits; it only shows the matter is active and moving through complainant-side evidence.',
      key_issues: [
        { text: 'Whether statutory demand notice service can be proved from the record.', source_refs: [{ label: 'Complaint bundle', url: '/my/business/documents/doc_001' }], display_rank: 1, stable_key: 'issue_notice_service' },
        { text: 'Whether legally enforceable debt and cheque issuance are supported by pleadings and exhibits.', source_refs: [{ label: 'Cheque papers', url: '/my/business/documents/doc_002' }], display_rank: 2, stable_key: 'issue_debt_liability' },
        { text: 'Whether delay in complainant cross-examination may affect evidence closure or costs.', source_refs: [{ label: 'Court timeline', url: '/my/business/vertical/legal/matters/matter_alpha' }], display_rank: 3, stable_key: 'issue_cross_delay' },
        { text: 'Whether the pending Crl MP changes the order in which cross-examination proceeds.', source_refs: [{ label: 'Latest court business', url: '/my/business/vertical/legal/matters/matter_alpha' }], display_rank: 4, stable_key: 'issue_crl_mp' },
        { text: 'Whether jurisdiction objections are still open after long pendency.', source_refs: [{ label: 'Authority check', url: 'https://indiankanoon.org/doc/13414287/' }], display_rank: 5, stable_key: 'issue_jurisdiction' },
      ],
      risks_to_watch: [
        {
          text: 'If postal acknowledgment or deemed-service material is missing, final arguments may become weaker.',
          label: 'Demand notice service proof',
          detail: 'Locate notice, postal receipt, tracking, and acknowledgment for service.',
          severity: 'high',
          why_it_matters: 'Notice service is a core Section 138 ingredient.',
          source_refs: [{ label: 'Complaint bundle', url: '/my/business/documents/doc_001' }],
          display_rank: 1,
          stable_key: 'risk_notice_service',
        },
        {
          text: 'Eight-year pendency with repeated cross-examination listings can invite stricter court control.',
          label: 'Cross-examination delay',
          detail: 'Avoid avoidable adjournment and keep witness availability clear.',
          severity: 'medium',
          why_it_matters: 'Delay can lead to costs or evidence closure pressure.',
          source_refs: [{ label: 'Court timeline · 47 hearings', url: '/my/business/vertical/legal/matters/matter_alpha' }],
          display_rank: 2,
          stable_key: 'risk_cross_delay',
        },
        {
          text: 'If the cheque return memo is not in the file, the dishonour ingredient will need manual confirmation.',
          label: 'Return memo check',
          detail: 'Verify the bank memo before finalizing cross notes.',
          severity: 'medium',
          why_it_matters: 'Dishonour proof connects the cheque to the statutory offence.',
          source_refs: [{ label: 'Cheque papers', url: '/my/business/documents/doc_002' }],
          display_rank: 3,
          stable_key: 'risk_return_memo',
        },
        {
          text: 'If P.W.1 is unavailable, another adjournment may weaken readiness.',
          label: 'Witness availability',
          detail: 'Confirm attendance through clerk follow-up before the date.',
          severity: 'low',
          why_it_matters: 'A ready witness avoids delay objections.',
          source_refs: [{ label: 'Latest court business', url: '/my/business/vertical/legal/matters/matter_alpha' }],
          display_rank: 4,
          stable_key: 'risk_witness',
        },
      ],
      lawyer_attention_points: [
        { text: 'Keep original demand notice, postal receipt, and tracking proof ready.', source_refs: [{ label: 'Complaint bundle', url: '/my/business/documents/doc_001' }], display_rank: 1, stable_key: 'attention_notice_proof' },
        { text: 'Confirm P.W.1 availability and cross-examination readiness with the clerk.', source_refs: [{ label: 'Latest court business', url: '/my/business/vertical/legal/matters/matter_alpha' }], display_rank: 2, stable_key: 'attention_pw1' },
        { text: 'Check whether the pending Crl MP needs separate arguments before cross begins.', source_refs: [{ label: 'Latest court business', url: '/my/business/vertical/legal/matters/matter_alpha' }], display_rank: 3, stable_key: 'attention_crl_mp' },
        { text: 'Mark the exact exhibit references for cheque, return memo, and notice before briefing senior.', source_refs: [{ label: 'Cheque papers', url: '/my/business/documents/doc_002' }], display_rank: 4, stable_key: 'attention_exhibits' },
        { text: 'Carry a short chronology of notices, cheque date, dishonour, and filing date.', source_refs: [{ label: 'Complaint bundle', url: '/my/business/documents/doc_001' }], display_rank: 5, stable_key: 'attention_chronology' },
        { text: 'Check if any advocate change affects appearance or vakalat records.', source_refs: [{ label: 'eCourts case record', url: '/my/business/vertical/legal/matters/matter_alpha' }], display_rank: 6, stable_key: 'attention_advocate' },
      ],
      missing_materials: [
        {
          text: 'Postal acknowledgment or tracking report was not found in checked material.',
          label: 'Service proof',
          detail: 'The brief found demand notice references, but not the final delivery proof.',
          severity: 'medium',
          source_refs: [{ label: 'Complaint bundle', url: '/my/business/documents/doc_001' }],
          display_rank: 1,
          stable_key: 'missing_notice_ack',
        },
      ],
      authority_cards: [
        {
          title: 'Dashrath Rupsingh Rathod v State of Maharashtra',
          citation: '(2014) 9 SCC 129',
          court: 'Supreme Court',
          ratio: 'Territorial jurisdiction in cheque dishonour matters depends on the dishonour location under the law then applicable.',
          applies_to_matter: 'Use this only to verify jurisdiction history and forum objections for the Guntur filing.',
          provider: 'Indian Kanoon',
          source_label: 'Judgment record',
          source_url: 'https://indiankanoon.org/doc/13414287/',
        },
        {
          title: 'Meters and Instruments Pvt. Ltd. v Kanchan Mehta',
          citation: '(2018) 1 SCC 560',
          court: 'Supreme Court',
          ratio: 'Section 138 proceedings should be handled pragmatically to reduce delay while preserving fair opportunity.',
          applies_to_matter: 'Long pendency and repeated cross listings may support an expedited evidence plan.',
          provider: 'Indian Kanoon',
          source_label: 'Judgment record',
          source_url: 'https://indiankanoon.org/doc/165988519/',
        },
        {
          title: 'Kusum Ingots & Alloys Ltd. v Pennar Peterson Securities Ltd.',
          citation: '(2000) 2 SCC 745',
          court: 'Supreme Court',
          ratio: 'Section 138 ingredients require close verification of notice, dishonour, and payment default.',
          applies_to_matter: 'Useful as a checklist authority for the complaint ingredients before final arguments.',
          provider: 'Indian Kanoon',
          source_label: 'Judgment record',
          source_url: 'https://indiankanoon.org/doc/1428439/',
        },
        {
          title: 'C.C. Alavi Haji v Palapetty Muhammed',
          citation: '(2007) 6 SCC 555',
          court: 'Supreme Court',
          ratio: 'Notice service and deemed service questions depend on the proof available in the record.',
          applies_to_matter: 'Use this while checking whether postal material is enough for service proof.',
          provider: 'Indian Kanoon',
          source_label: 'Judgment record',
          source_url: 'https://indiankanoon.org/doc/1181/',
        },
      ],
      authorities_to_verify: [
        {
          text: 'Dashrath Rupsingh Rathod v State of Maharashtra',
          label: '(2014) 9 SCC 129',
          detail: 'Verify jurisdiction relevance against current NI Act amendments and local facts.',
          source_refs: ['doc_001'],
          stable_key: 'authority_dashrath',
        },
      ],
      supporting_law: 'Section 138 NI Act authorities were identified for lawyer verification before citation.',
      checked_material_summary: ['1 court record', '2 linked files', '2 authorities'],
      sources_checked: [
        { label: 'eCourts case record dated 14 May 2026', type: 'court_snapshot', source_id: 'snapshot_alpha_refresh', locator: 'eCourts record' },
        { label: 'Complaint and demand notice bundle', type: 'uploaded_document', source_id: 'doc_001', locator: 'linked document' },
        { label: 'Cheque return memo and account papers', type: 'uploaded_document', source_id: 'doc_002', locator: 'linked document' },
      ],
      warnings: [
        { code: 'verify_authorities', message: 'Verify authorities and procedural position before citing in court.' },
      ],
      source_count: 5,
    },
    status: {
      run_status: 'completed',
      latest_summary_id: 'summary_alpha_latest',
      active_summary_id: 'summary_alpha_latest',
      failure_reason: null,
      completed_at: '2026-05-14T11:15:00Z',
      updated_at: '2026-05-14T11:15:00Z',
    },
    refresh: {
      refresh_status: 'pending',
      latest_summary_id: 'summary_alpha_latest',
      summary_id: 'summary_alpha_latest',
      base_summary_id: 'summary_alpha_latest',
      source_delta_count: 1,
      source_change_types: ['uploaded_document'],
      can_refresh: true,
      refresh_mode: 'delta_aware_refresh',
      brief_source_status: 'brief_update_available',
      source_delta_summary: {
        headline: '1 new source.',
        attention_level: 'action',
        primary_change_type: 'source_added',
        added_count: 1,
        removed_count: 0,
        content_changed_count: 0,
        context_changed_count: 0,
        processing_enriched_count: 0,
        quiet_count: 0,
        court_signal_count: 0,
      },
      court_signal_count: 0,
      highest_signal_severity: null,
      brief_update_source_count: 1,
      brief_update_score: 7,
      brief_update_reason_codes: ['order_document_changed'],
    },
  };
}

function legalTimelineEvents(): any[] {
  return [
    {
      event_id: 'event_alpha_latest',
      matter_id: 'matter_alpha',
      business_id: 'biz_demo_001',
      provider: 'ecourts_india',
      event_type: 'hearing',
      event_date: '2026-05-14',
      title: 'Cross Examination of P.W.1',
      description: 'Business: Accused await report. Complainant called present. Crl MP pending for cross-examination of P.W.1.',
      business_text: 'Accused await report. Complainant called present. Crl MP pending for cross-examination of P.W.1.',
      next_hearing_date: '2026-06-24',
      source_type: 'court_data',
      source_ref: 'courtCaseData.businessOnDateEntries[0]',
      source_snapshot_id: 'snapshot_alpha_refresh',
      importance: 'important',
      confidence: 0.92,
      review_status: 'unreviewed',
      trust_state: 'ai_extracted_needs_review',
      is_active: true,
      created_at: '2026-05-14T10:00:00Z',
      updated_at: '2026-05-14T10:00:00Z',
    },
    {
      event_id: 'event_alpha_first',
      matter_id: 'matter_alpha',
      business_id: 'biz_demo_001',
      provider: 'ecourts_india',
      event_type: 'hearing',
      event_date: '2026-04-20',
      title: 'Summons',
      description: 'Summons issued to defendant. Next for appearance.',
      business_text: 'Summons issued to defendant. Next for appearance.',
      next_hearing_date: '2026-05-01',
      source_type: 'court_data',
      source_ref: 'courtCaseData.historyOfCaseHearings[1]',
      source_snapshot_id: 'snapshot_alpha_import',
      importance: 'normal',
      confidence: 0.9,
      review_status: 'unreviewed',
      trust_state: 'ai_extracted_needs_review',
      is_active: true,
      created_at: '2026-04-20T10:00:00Z',
      updated_at: '2026-04-20T10:00:00Z',
    },
  ];
}

function legalChangeSignals(): any[] {
  return [
    {
      change_id: 'change_alpha_next_date',
      matter_id: 'matter_alpha',
      business_id: 'biz_demo_001',
      change_kind: 'next_date_changed',
      title: 'Hearing date updated',
      description: 'Next hearing moved to 24 June 2026.',
      detected_at: '2026-05-14T10:00:00Z',
      source_type: 'case_detail',
      source_ref: 'courtCaseData.nextHearingDate',
      source_snapshot_id: 'snapshot_alpha_refresh',
      previous_value: '2026-05-14',
      new_value: '2026-06-24',
      severity: 'critical',
      urgency: 'urgent',
      materiality_score: 95,
      trust_state: 'provider_verified',
      is_new_since_last_review: true,
      is_active: true,
      created_at: '2026-05-14T10:00:00Z',
      updated_at: '2026-05-14T10:00:00Z',
    },
  ];
}

function legalSourceSnapshot(): any {
  const matter = legalMatters('default')[0];
  const timeline = legalTimelineEvents();
  return {
    snapshot_id: 'snapshot_alpha_refresh',
    matter_id: 'matter_alpha',
    provider: 'ecourts_india',
    provider_request_id: 'provider_alpha_refresh',
    request_kind: 'case_refresh',
    request_hash: 'hash_alpha_refresh',
    status: 'confirmed',
    redacted: true,
    stored: true,
    created_at: '2026-05-01T10:00:00Z',
    updated_at: '2026-05-01T10:00:00Z',
    expires_at: '2026-08-01T10:00:00Z',
    warnings: [],
    source_refs: [],
    normalized_payload: {
      matter: {
        ...matter,
        filing_date: '2026-03-10',
        registration_date: '2026-03-15',
        first_hearing_date: '2026-04-20',
        trust_state: 'ai_extracted_needs_review',
      },
      legal_provisions: [
        { raw_text: 'Code of Civil Procedure, Order XXXIX Rules 1 and 2', source_ref: 'courtCaseData.acts[0]' },
      ],
      applications: [
        {
          ia_number: 'IA 12/2026',
          particular: 'Temporary injunction',
          status: 'Pending',
          source_ref: 'courtCaseData.interlocutoryApplications[0]',
        },
      ],
      process_events: [
        { title: 'Summons issued', status: 'Issued', source_ref: 'courtCaseData.processes[0]' },
      ],
      lower_court_context: [
        { court_name: 'Trial Court, Bengaluru', case_number: 'OS 142/2026', decision_date: '2026-03-15' },
      ],
      timeline_events: timeline,
      orders: [
        {
          order_id: 'order_alpha_001',
          order_date: '2026-05-01',
          title: 'Order dated 01 May 2026',
          filename: 'order-alpha-001.pdf',
          text_available: false,
          markdown_available: false,
          trust_state: 'ai_extracted_needs_review',
          source_ref: 'courtCaseData.interimOrders[0]',
        },
      ],
      obligation_candidates: [],
      change_signals: legalChangeSignals(),
      source_index: {},
    },
    raw_payload: { data: { courtCaseData: { cnr: matter.cnr_number, nextHearingDate: matter.next_date } } },
  };
}

function businessForRoute(data: MockData, routeCase: ResponsiveRouteCase): MockData['business'] {
  if (routeCase.slug !== 'owner_chat' && !routeCase.slug.startsWith('legal_')) {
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
  const catalog = data.toolNames.map((name, index) => ({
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
  return [
    {
      tool_id: 'tool_document_search',
      name: 'Document Search',
      slug: 'document_search',
      description: 'Search uploaded workspace documents.',
      short_description: 'Search workspace documents.',
      category: 'retrieval',
      tier: 'free',
      icon: 'search',
      is_featured: true,
      requires_document: false,
      available: true,
      enabled: true,
      tags: ['documents', 'search'],
      source: 'system',
      side_effect: 'read',
    },
    ...catalog,
  ];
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

function queryResponse(data: MockData, requestPayload: Record<string, any> = {}): any {
  const activeContext = activeContextFromRequest(requestPayload);
  return {
    success: true,
    data: {
      schema_version: 'query_response.v1',
      request_id: 'req_responsive_mock',
      trace_id: 'trace_responsive_mock',
      session_id: requestPayload['session_id'] || (requestPayload['client_session_id'] ? 'session_responsive_mock' : undefined),
      active_context: activeContext,
      scope_revision: activeContext?.['revision'] ?? 0,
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

function activeContextFromRequest(requestPayload: Record<string, any>): Record<string, any> {
  const selected = requestPayload['selected_context'] || {};
  const mode = selected.mode || 'general';
  if (selected.action === 'clear') {
    return {
      mode: 'general',
      documents: { ids: [], labels: [] },
      record: null,
      knowledge: { entry_ids: [], labels: [] },
      origin: selected.origin || null,
      revision: 1,
    };
  }
  return {
    mode,
    documents: selected.documents || { ids: [], labels: [] },
    record: selected.record || null,
    knowledge: selected.knowledge || { entry_ids: [], labels: [] },
    origin: selected.origin || null,
    revision: 1,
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

    const legalMatterMatch = pathname.match(/^\/businesses\/me\/verticals\/legal\/matters\/([^/]+)$/);
    if (legalMatterMatch) {
      const matter = legalMatters(state).find(item => item.matter_id === legalMatterMatch[1]);
      await respond(route, matter ? 200 : 404, matter ? ok({ matter }) : ok({ message: 'Matter not found' }));
      return;
    }

    const legalMatterTimelineMatch = pathname.match(/^\/businesses\/me\/verticals\/legal\/matters\/([^/]+)\/timeline$/);
    if (legalMatterTimelineMatch) {
      await respond(route, 200, ok({ timeline_events: legalTimelineEvents() }));
      return;
    }

    const legalMatterObligationsMatch = pathname.match(/^\/businesses\/me\/verticals\/legal\/matters\/([^/]+)\/obligations$/);
    if (legalMatterObligationsMatch) {
      await respond(route, 200, ok({ obligations: [] }));
      return;
    }

    const legalMatterChangeSignalsMatch = pathname.match(/^\/businesses\/me\/verticals\/legal\/matters\/([^/]+)\/change-signals$/);
    if (legalMatterChangeSignalsMatch) {
      await respond(route, 200, ok({ change_signals: legalChangeSignals() }));
      return;
    }

    const legalMatterSourceSnapshotMatch = pathname.match(/^\/businesses\/me\/verticals\/legal\/matters\/([^/]+)\/source-snapshot$/);
    if (legalMatterSourceSnapshotMatch) {
      await respond(route, 200, ok({ source_snapshot: legalSourceSnapshot() }));
      return;
    }

    const legalMatterIntelligenceMatch = pathname.match(/^\/businesses\/me\/verticals\/legal\/matters\/([^/]+)\/intelligence-brief\/latest$/);
    if (legalMatterIntelligenceMatch) {
      const intelligence = legalMatterIntelligence(legalMatterIntelligenceMatch[1], state);
      await respond(route, intelligence ? 200 : 404, intelligence ? ok(intelligence) : ok({ message: 'Matter not found' }));
      return;
    }

    const legalMatterIntelligenceRefreshMatch = pathname.match(/^\/businesses\/me\/verticals\/legal\/matters\/([^/]+)\/intelligence-brief\/refresh$/);
    if (method === 'POST' && legalMatterIntelligenceRefreshMatch) {
      await respond(route, 200, ok({
        refresh_status: 'queued',
        latest_summary_id: 'summary_alpha_latest',
        summary_id: 'summary_alpha_latest',
        base_summary_id: 'summary_alpha_latest',
        source_delta_count: 1,
        source_change_types: ['uploaded_document'],
        can_refresh: true,
        refresh_mode: 'delta_aware_refresh',
        brief_source_status: 'brief_update_available',
        source_delta_summary: {
          headline: '1 new source.',
          attention_level: 'action',
          primary_change_type: 'source_added',
          added_count: 1,
          removed_count: 0,
          content_changed_count: 0,
          context_changed_count: 0,
          processing_enriched_count: 0,
          quiet_count: 0,
          court_signal_count: 0,
        },
        court_signal_count: 0,
        highest_signal_severity: null,
        brief_update_source_count: 1,
        brief_update_score: 7,
        brief_update_reason_codes: ['order_document_changed'],
      }));
      return;
    }

    const legalMatterReadinessLatestMatch = pathname.match(/^\/businesses\/me\/verticals\/legal\/matters\/([^/]+)\/readiness\/latest$/);
    if (legalMatterReadinessLatestMatch) {
      await respond(route, 200, ok({ packet: null }));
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
      const documentId = url.searchParams.get('document_id');
      const list = documentId ? [] : sessions(data, state);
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
      let requestPayload: Record<string, any> = {};
      try {
        requestPayload = request.postDataJSON();
      } catch {
        requestPayload = {};
      }
      await respond(route, 200, queryResponse(data, requestPayload));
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
