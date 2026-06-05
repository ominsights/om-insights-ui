import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../../src/environments/environment';
import { LegalMatterApiService } from '../../../../../src/app/verticals/legal/services/legal-matter-api.service';

describe('LegalMatterApiService path and query contract', () => {
  let service: LegalMatterApiService;
  let http: HttpTestingController;
  const apiUrl = `${environment.apiUrl}/businesses/me/verticals/legal`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [LegalMatterApiService] });
    service = TestBed.inject(LegalMatterApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('trims list search and sends only legal vertical Business Service routes', () => {
    service.listMatters({ q: '  cnr  ', status: 'active', page: 2, page_size: 10 }).subscribe();

    const request = http.expectOne(req => req.url === `${apiUrl}/matters`);
    expect(request.request.params.get('q')).toBe('cnr');
    expect(request.request.params.get('status')).toBe('active');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('page_size')).toBe('10');
    request.flush({ success: true, data: { matters: [], total: 0, page: 2, page_size: 10 } });
  });

  it('encodes opaque matter, action, and document ids in path segments', () => {
    service.unlinkObligationProofDocument('matter/1', 'action 2', 'doc/3').subscribe();

    http.expectOne(`${apiUrl}/matters/matter%2F1/obligations/action%202/proof-documents/doc%2F3`)
      .flush({ success: true, data: { obligation: {} } });
  });

  it('uses product-named intelligence routes, not ai-summary routes', () => {
    service.getMatterIntelligence('matter/1').subscribe();

    const request = http.expectOne(`${apiUrl}/matters/matter%2F1/intelligence-brief/latest`);
    expect(request.request.url).not.toContain('ai-summary');
    request.flush({ success: true, data: { brief: null, status: null, refresh: null } });
  });

  it('maps matter CRUD, import, document, and timeline routes through Business Service envelopes', () => {
    let dashboard: any = null;
    service.getDashboardSummary().subscribe(value => { dashboard = value; });
    http.expectOne(`${apiUrl}/dashboard-summary`)
      .flush({ success: true, data: { summary: { open_matters: 2 } } });
    expect(dashboard.open_matters).toBe(2);

    let created: any = null;
    service.createMatter({ title: 'New matter' } as any).subscribe(value => { created = value; });
    http.expectOne(`${apiUrl}/matters`)
      .flush({ success: true, data: { matter: { matter_id: 'matter_1' } } });
    expect(created.matter_id).toBe('matter_1');

    let preview: any = null;
    service.previewImportFromCnr({ cnr_number: 'CNR1' } as any).subscribe(value => { preview = value; });
    http.expectOne(`${apiUrl}/matters/import-cnr/preview`)
      .flush({ success: true, data: { refresh_snapshot_id: 'snap_1' } });
    expect(preview.refresh_snapshot_id).toBe('snap_1');

    service.checkImportRefresh('snap/1').subscribe();
    http.expectOne(`${apiUrl}/matters/import-cnr/preview/snap%2F1`)
      .flush({ success: true, data: {} });

    service.confirmImportFromCnr({
      snapshot_id: 'snap_1',
      representation: {
        represented_side: 'petitioner',
        selected_party_refs: ['petitioner:0'],
        selection_mode: 'single',
      },
    }).subscribe();
    http.expectOne(`${apiUrl}/matters/import-cnr/confirm`)
      .flush({
        success: true,
        data: { matter_id: 'matter_1', snapshot_id: 'snap_1', created_new_matter: true, matter: {} },
      });

    service.getMatter('matter/1').subscribe(value => { created = value; });
    http.expectOne(`${apiUrl}/matters/matter%2F1`)
      .flush({ success: true, data: { matter: { matter_id: 'matter_1' } } });
    expect(created.matter_id).toBe('matter_1');

    service.updateMatter('matter/1', { title: 'Updated' } as any).subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1`)
      .flush({ success: true, data: { matter: { matter_id: 'matter_1' } } });

    service.deleteMatter('matter/1').subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1`)
      .flush({ success: true, data: { matter_id: 'matter_1' } });

    service.linkDocuments('matter/1', { document_ids: ['doc_1'] } as any).subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/documents/link`)
      .flush({ success: true, data: { matter: { matter_id: 'matter_1' } } });

    service.linkTimelineDocument('matter/1', 'event/2', { document_id: 'doc_1' } as any).subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/timeline/event%2F2/document`)
      .flush({ success: true, data: { timeline_event: { event_id: 'event_2' } } });

    service.unlinkTimelineDocument('matter/1', 'event/2', 'doc/3').subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/timeline/event%2F2/documents/doc%2F3`)
      .flush({ success: true, data: { timeline_event: { event_id: 'event_2' } } });

    service.checkForUpdates('matter/1').subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/check-updates`)
      .flush({ success: true, data: { has_updates: false } });

    service.getSourceSnapshot('matter/1').subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/source-snapshot`)
      .flush({ success: true, data: { source_snapshot: { snapshot_id: 'snap_1' } } });
  });

  it('maps obligations, change signals, hearings, and readiness routes without inventing state', () => {
    service.refreshMatterIntelligence('matter/1', { force: true } as any).subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/intelligence-brief/refresh`)
      .flush({ success: true, data: { status: 'queued' } });

    service.listTimeline('matter/1').subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/timeline`)
      .flush({ success: true, data: { timeline_events: [{ event_id: 'event_1' }] } });

    service.listObligations('matter/1', true).subscribe();
    const obligations = http.expectOne(req => req.url === `${apiUrl}/matters/matter%2F1/obligations`);
    expect(obligations.request.params.get('include_dismissed')).toBe('true');
    obligations.flush({ success: true, data: { obligations: [{ action_id: 'action_1' }] } });

    service.listObligationsPage('matter/1', { includeDismissed: true, limit: 100, offset: 200 }).subscribe();
    const obligationPage = http.expectOne(req => req.url === `${apiUrl}/matters/matter%2F1/obligations`);
    expect(obligationPage.request.params.get('include_dismissed')).toBe('true');
    expect(obligationPage.request.params.get('limit')).toBe('100');
    expect(obligationPage.request.params.get('offset')).toBe('200');
    obligationPage.flush({
      success: true,
      data: { obligations: [{ action_id: 'action_2' }], page: { limit: 100, offset: 200, total: 250 } },
    });

    service.requestObligationReview('matter/1', { force_rerun: true }).subscribe();
    const reviewRequest = http.expectOne(`${apiUrl}/matters/matter%2F1/obligations/review`);
    expect(reviewRequest.request.body).toEqual({ force_rerun: true });
    reviewRequest.flush({ success: true, data: { obligation_review_run: { run_id: 'run_2', status: 'queued' } } });

    service.getObligationReviewStatus('matter/1').subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/obligations/review-status`)
      .flush({ success: true, data: { obligation_review_run: { run_id: 'run_2', status: 'completed' } } });

    service.reviewObligation('matter/1', 'action/2', { status: 'dismissed' } as any).subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/obligations/action%2F2/review`)
      .flush({ success: true, data: { obligation: { action_id: 'action_2' } } });

    service.restoreObligation('matter/1', 'action/2').subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/obligations/action%2F2/restore`)
      .flush({ success: true, data: { obligation: { action_id: 'action_2' } } });

    service.linkObligationProofDocuments('matter/1', 'action/2', { document_ids: ['doc_1'] } as any).subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/obligations/action%2F2/proof-documents`)
      .flush({ success: true, data: { obligation: { action_id: 'action_2' } } });

    service.logHearingOutcome('matter/1', { outcome: 'adjourned' } as any).subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/timeline/post-hearing`)
      .flush({ success: true, data: { timeline_event: { event_id: 'event_3' } } });

    service.listChangeSignals('matter/1').subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/change-signals`)
      .flush({ success: true, data: { change_signals: [{ change_id: 'change_1' }] } });

    service.reviewChangeSignal('matter/1', 'change/2', { status: 'accepted' } as any).subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/change-signals/change%2F2`)
      .flush({ success: true, data: { change_signal: { change_id: 'change_2' } } });

    service.prepareReadinessPacket('matter/1').subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/readiness/prepare`)
      .flush({ success: true, data: { packet: { packet_id: 'packet_1' } } });

    service.augmentReadinessPacket('matter/1').subscribe();
    const augment = http.expectOne(`${apiUrl}/matters/matter%2F1/readiness/augment`);
    expect(augment.request.body).toEqual({ base_packet_id: null });
    augment.flush({ success: true, data: { packet: { packet_id: 'packet_2' } } });

    service.getLatestReadinessPacket('matter/1').subscribe();
    http.expectOne(`${apiUrl}/matters/matter%2F1/readiness/latest`)
      .flush({ success: true, data: { packet: null } });
  });
});
