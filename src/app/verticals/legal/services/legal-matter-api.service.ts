/**
 * Legal vertical API adapter. It calls Business Service legal endpoints for matter
 * CRUD, imports, sync, linked documents, readiness, and matter-scoped operations.
 */
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiResponse } from '@core/models/api.model';
import { environment } from '@env';
import {
  ConfirmLegalMatterImportPayload,
  CreateLegalMatterPayload,
  ImportLegalMatterPreviewPayload,
  LegalChangeSignal,
  LegalHearingOutcomeResult,
  LinkLegalMatterDocumentsPayload,
  LinkLegalTimelineDocumentPayload,
  LinkLegalObligationProofDocumentsPayload,
  LogLegalHearingOutcomePayload,
  LegalMatter,
  LegalMatterCheckUpdatesResult,
  LegalMatterIntelligenceRefreshStatus,
  LegalMatterIntelligenceResponse,
  LegalDashboardSummary,
  LegalMatterImportConfirm,
  LegalMatterImportPreviewResult,
  LegalMatterListParams,
  LegalMatterListResponse,
  LegalReadinessPacket,
  LegalObligation,
  LegalObligationListParams,
  LegalObligationListResponse,
  LegalObligationReviewRun,
  LegalMatterSourceSnapshot,
  RequestLegalObligationReviewPayload,
  ReviewLegalChangeSignalPayload,
  ReviewLegalObligationPayload,
  LegalTimelineEvent,
  UpdateLegalMatterPayload,
} from '../models/legal-matter.model';

@Injectable()
export class LegalMatterApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/businesses/me/verticals/legal`;

  listMatters(params: LegalMatterListParams = {}): Observable<LegalMatterListResponse> {
    let httpParams = new HttpParams()
      .set('page', String(params.page ?? 1))
      .set('page_size', String(params.page_size ?? 25));

    if (params.status) {
      httpParams = httpParams.set('status', params.status);
    }
    if (params.q?.trim()) {
      httpParams = httpParams.set('q', params.q.trim());
    }
    if (params.date) {
      httpParams = httpParams.set('date', params.date);
    }

    return this.http
      .get<ApiResponse<LegalMatterListResponse>>(`${this.apiUrl}/matters`, { params: httpParams })
      .pipe(map(response => response.data));
  }

  getDashboardSummary(): Observable<LegalDashboardSummary> {
    return this.http
      .get<ApiResponse<{ summary: LegalDashboardSummary }>>(`${this.apiUrl}/dashboard-summary`)
      .pipe(map(response => response.data.summary));
  }

  createMatter(payload: CreateLegalMatterPayload): Observable<LegalMatter> {
    return this.http
      .post<ApiResponse<{ matter: LegalMatter }>>(`${this.apiUrl}/matters`, payload)
      .pipe(map(response => response.data.matter));
  }

  previewImportFromCnr(payload: ImportLegalMatterPreviewPayload): Observable<LegalMatterImportPreviewResult> {
    return this.http
      .post<ApiResponse<LegalMatterImportPreviewResult>>(`${this.apiUrl}/matters/import-cnr/preview`, payload)
      .pipe(map(response => response.data));
  }

  checkImportRefresh(refreshSnapshotId: string): Observable<LegalMatterImportPreviewResult> {
    const snapshotId = this.pathId(refreshSnapshotId);
    return this.http
      .post<ApiResponse<LegalMatterImportPreviewResult>>(`${this.apiUrl}/matters/import-cnr/preview/${snapshotId}`, {})
      .pipe(map(response => response.data));
  }

  confirmImportFromCnr(payload: ConfirmLegalMatterImportPayload): Observable<LegalMatterImportConfirm> {
    return this.http
      .post<ApiResponse<LegalMatterImportConfirm>>(`${this.apiUrl}/matters/import-cnr/confirm`, payload)
      .pipe(map(response => response.data));
  }

  getMatter(matterId: string): Observable<LegalMatter> {
    const id = this.pathId(matterId);
    return this.http
      .get<ApiResponse<{ matter: LegalMatter }>>(`${this.apiUrl}/matters/${id}`)
      .pipe(map(response => response.data.matter));
  }

  updateMatter(matterId: string, payload: UpdateLegalMatterPayload): Observable<LegalMatter> {
    const id = this.pathId(matterId);
    return this.http
      .patch<ApiResponse<{ matter: LegalMatter }>>(`${this.apiUrl}/matters/${id}`, payload)
      .pipe(map(response => response.data.matter));
  }

  deleteMatter(matterId: string): Observable<void> {
    const id = this.pathId(matterId);
    return this.http
      .delete<ApiResponse<{ matter_id: string }>>(`${this.apiUrl}/matters/${id}`)
      .pipe(map(() => void 0));
  }

  linkDocuments(matterId: string, payload: LinkLegalMatterDocumentsPayload): Observable<LegalMatter> {
    const id = this.pathId(matterId);
    return this.http
      .post<ApiResponse<{ matter: LegalMatter }>>(`${this.apiUrl}/matters/${id}/documents/link`, payload)
      .pipe(map(response => response.data.matter));
  }

  linkTimelineDocument(
    matterId: string,
    eventId: string,
    payload: LinkLegalTimelineDocumentPayload
  ): Observable<LegalTimelineEvent> {
    const id = this.pathId(matterId);
    const timelineId = this.pathId(eventId);
    return this.http
      .post<ApiResponse<{ timeline_event: LegalTimelineEvent }>>(`${this.apiUrl}/matters/${id}/timeline/${timelineId}/document`, payload)
      .pipe(map(response => response.data.timeline_event));
  }

  unlinkTimelineDocument(matterId: string, eventId: string, documentId: string): Observable<LegalTimelineEvent> {
    const id = this.pathId(matterId);
    const timelineId = this.pathId(eventId);
    const docId = this.pathId(documentId);
    return this.http
      .delete<ApiResponse<{ timeline_event: LegalTimelineEvent }>>(`${this.apiUrl}/matters/${id}/timeline/${timelineId}/documents/${docId}`)
      .pipe(map(response => response.data.timeline_event));
  }

  checkForUpdates(matterId: string): Observable<LegalMatterCheckUpdatesResult> {
    const id = this.pathId(matterId);
    return this.http
      .post<ApiResponse<LegalMatterCheckUpdatesResult>>(`${this.apiUrl}/matters/${id}/check-updates`, {})
      .pipe(map(response => response.data));
  }

  getSourceSnapshot(matterId: string): Observable<LegalMatterSourceSnapshot> {
    const id = this.pathId(matterId);
    return this.http
      .get<ApiResponse<{ source_snapshot: LegalMatterSourceSnapshot }>>(`${this.apiUrl}/matters/${id}/source-snapshot`)
      .pipe(map(response => response.data.source_snapshot));
  }

  getMatterIntelligence(matterId: string): Observable<LegalMatterIntelligenceResponse> {
    const id = this.pathId(matterId);
    return this.http
      .get<ApiResponse<LegalMatterIntelligenceResponse>>(`${this.apiUrl}/matters/${id}/intelligence-brief/latest`)
      .pipe(map(response => response.data));
  }

  refreshMatterIntelligence(
    matterId: string,
    _options: { force?: boolean } = {}
  ): Observable<LegalMatterIntelligenceRefreshStatus> {
    const id = this.pathId(matterId);
    return this.http
      .post<ApiResponse<LegalMatterIntelligenceRefreshStatus>>(`${this.apiUrl}/matters/${id}/intelligence-brief/refresh`, {})
      .pipe(map(response => response.data));
  }

  listTimeline(matterId: string): Observable<LegalTimelineEvent[]> {
    const id = this.pathId(matterId);
    return this.http
      .get<ApiResponse<{ timeline_events: LegalTimelineEvent[] }>>(`${this.apiUrl}/matters/${id}/timeline`)
      .pipe(map(response => response.data.timeline_events));
  }

  listObligations(matterId: string, includeDismissed = false): Observable<LegalObligation[]> {
    return this.listObligationsPage(matterId, { includeDismissed }).pipe(
      map(response => response.obligations)
    );
  }

  listObligationsPage(
    matterId: string,
    params: LegalObligationListParams = {}
  ): Observable<LegalObligationListResponse> {
    const id = this.pathId(matterId);
    let httpParams = new HttpParams()
      .set('limit', String(params.limit ?? 50))
      .set('offset', String(params.offset ?? 0));
    if (params.includeDismissed) {
      httpParams = httpParams.set('include_dismissed', 'true');
    }
    if (params.reviewStatus) {
      httpParams = httpParams.set('review_status', params.reviewStatus);
    }
    if (params.lifecycleStatus) {
      httpParams = httpParams.set('lifecycle_status', params.lifecycleStatus);
    }
    if (params.sourceType) {
      httpParams = httpParams.set('source_type', params.sourceType);
    }
    return this.http
      .get<ApiResponse<LegalObligationListResponse>>(`${this.apiUrl}/matters/${id}/obligations`, { params: httpParams })
      .pipe(map(response => response.data));
  }

  requestObligationReview(
    matterId: string,
    payload: RequestLegalObligationReviewPayload
  ): Observable<LegalObligationReviewRun> {
    const id = this.pathId(matterId);
    return this.http
      .post<ApiResponse<{ obligation_review_run: LegalObligationReviewRun }>>(`${this.apiUrl}/matters/${id}/obligations/review`, payload)
      .pipe(map(response => response.data.obligation_review_run));
  }

  getObligationReviewStatus(matterId: string): Observable<LegalObligationReviewRun> {
    const id = this.pathId(matterId);
    return this.http
      .get<ApiResponse<{ obligation_review_run: LegalObligationReviewRun }>>(`${this.apiUrl}/matters/${id}/obligations/review-status`)
      .pipe(map(response => response.data.obligation_review_run));
  }

  reviewObligation(
    matterId: string,
    actionId: string,
    payload: ReviewLegalObligationPayload
  ): Observable<LegalObligation> {
    const id = this.pathId(matterId);
    const obligationId = this.pathId(actionId);
    return this.http
      .post<ApiResponse<{ obligation: LegalObligation }>>(`${this.apiUrl}/matters/${id}/obligations/${obligationId}/review`, payload)
      .pipe(map(response => response.data.obligation));
  }

  restoreObligation(matterId: string, actionId: string): Observable<LegalObligation> {
    const id = this.pathId(matterId);
    const obligationId = this.pathId(actionId);
    return this.http
      .post<ApiResponse<{ obligation: LegalObligation }>>(`${this.apiUrl}/matters/${id}/obligations/${obligationId}/restore`, {})
      .pipe(map(response => response.data.obligation));
  }

  linkObligationProofDocuments(
    matterId: string,
    actionId: string,
    payload: LinkLegalObligationProofDocumentsPayload
  ): Observable<LegalObligation> {
    const id = this.pathId(matterId);
    const obligationId = this.pathId(actionId);
    return this.http
      .post<ApiResponse<{ obligation: LegalObligation }>>(`${this.apiUrl}/matters/${id}/obligations/${obligationId}/proof-documents`, payload)
      .pipe(map(response => response.data.obligation));
  }

  unlinkObligationProofDocument(
    matterId: string,
    actionId: string,
    documentId: string
  ): Observable<LegalObligation> {
    const id = this.pathId(matterId);
    const obligationId = this.pathId(actionId);
    const docId = this.pathId(documentId);
    return this.http
      .delete<ApiResponse<{ obligation: LegalObligation }>>(`${this.apiUrl}/matters/${id}/obligations/${obligationId}/proof-documents/${docId}`)
      .pipe(map(response => response.data.obligation));
  }

  logHearingOutcome(
    matterId: string,
    payload: LogLegalHearingOutcomePayload
  ): Observable<LegalHearingOutcomeResult> {
    const id = this.pathId(matterId);
    return this.http
      .post<ApiResponse<LegalHearingOutcomeResult>>(`${this.apiUrl}/matters/${id}/timeline/post-hearing`, payload)
      .pipe(map(response => response.data));
  }

  listChangeSignals(matterId: string): Observable<LegalChangeSignal[]> {
    const id = this.pathId(matterId);
    return this.http
      .get<ApiResponse<{ change_signals: LegalChangeSignal[] }>>(`${this.apiUrl}/matters/${id}/change-signals`)
      .pipe(map(response => response.data.change_signals));
  }

  reviewChangeSignal(
    matterId: string,
    changeId: string,
    payload: ReviewLegalChangeSignalPayload
  ): Observable<LegalChangeSignal> {
    const id = this.pathId(matterId);
    const signalId = this.pathId(changeId);
    return this.http
      .patch<ApiResponse<{ change_signal: LegalChangeSignal }>>(`${this.apiUrl}/matters/${id}/change-signals/${signalId}`, payload)
      .pipe(map(response => response.data.change_signal));
  }

  prepareReadinessPacket(matterId: string): Observable<LegalReadinessPacket> {
    const id = this.pathId(matterId);
    return this.http
      .post<ApiResponse<{ packet: LegalReadinessPacket }>>(`${this.apiUrl}/matters/${id}/readiness/prepare`, {})
      .pipe(map(response => response.data.packet));
  }

  augmentReadinessPacket(matterId: string, basePacketId?: string | null): Observable<LegalReadinessPacket> {
    const id = this.pathId(matterId);
    return this.http
      .post<ApiResponse<{ packet: LegalReadinessPacket }>>(`${this.apiUrl}/matters/${id}/readiness/augment`, {
        base_packet_id: basePacketId ?? null,
      })
      .pipe(map(response => response.data.packet));
  }

  getLatestReadinessPacket(matterId: string): Observable<LegalReadinessPacket | null> {
    const id = this.pathId(matterId);
    return this.http
      .get<ApiResponse<{ packet: LegalReadinessPacket | null }>>(`${this.apiUrl}/matters/${id}/readiness/latest`)
      .pipe(map(response => response.data.packet));
  }

  private pathId(value: string): string {
    return encodeURIComponent(value);
  }
}
