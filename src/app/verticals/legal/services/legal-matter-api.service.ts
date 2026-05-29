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
  ExtractLegalObligationsPayload,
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
  LegalMatterIntelligenceRefreshPayload,
  LegalMatterIntelligenceResponse,
  LegalDashboardSummary,
  LegalMatterImportConfirm,
  LegalMatterImportPreviewResult,
  LegalMatterListParams,
  LegalMatterListResponse,
  LegalReadinessPacket,
  LegalObligation,
  LegalObligationExtractionRun,
  LegalMatterSourceSnapshot,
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
    return this.http
      .post<ApiResponse<LegalMatterImportPreviewResult>>(`${this.apiUrl}/matters/import-cnr/preview/${refreshSnapshotId}`, {})
      .pipe(map(response => response.data));
  }

  confirmImportFromCnr(payload: ConfirmLegalMatterImportPayload): Observable<LegalMatterImportConfirm> {
    return this.http
      .post<ApiResponse<LegalMatterImportConfirm>>(`${this.apiUrl}/matters/import-cnr/confirm`, payload)
      .pipe(map(response => response.data));
  }

  getMatter(matterId: string): Observable<LegalMatter> {
    return this.http
      .get<ApiResponse<{ matter: LegalMatter }>>(`${this.apiUrl}/matters/${matterId}`)
      .pipe(map(response => response.data.matter));
  }

  updateMatter(matterId: string, payload: UpdateLegalMatterPayload): Observable<LegalMatter> {
    return this.http
      .patch<ApiResponse<{ matter: LegalMatter }>>(`${this.apiUrl}/matters/${matterId}`, payload)
      .pipe(map(response => response.data.matter));
  }

  deleteMatter(matterId: string): Observable<void> {
    return this.http
      .delete<ApiResponse<{ matter_id: string }>>(`${this.apiUrl}/matters/${matterId}`)
      .pipe(map(() => void 0));
  }

  linkDocuments(matterId: string, payload: LinkLegalMatterDocumentsPayload): Observable<LegalMatter> {
    return this.http
      .post<ApiResponse<{ matter: LegalMatter }>>(`${this.apiUrl}/matters/${matterId}/documents/link`, payload)
      .pipe(map(response => response.data.matter));
  }

  linkTimelineDocument(
    matterId: string,
    eventId: string,
    payload: LinkLegalTimelineDocumentPayload
  ): Observable<LegalTimelineEvent> {
    return this.http
      .post<ApiResponse<{ timeline_event: LegalTimelineEvent }>>(`${this.apiUrl}/matters/${matterId}/timeline/${eventId}/document`, payload)
      .pipe(map(response => response.data.timeline_event));
  }

  unlinkTimelineDocument(matterId: string, eventId: string, documentId: string): Observable<LegalTimelineEvent> {
    return this.http
      .delete<ApiResponse<{ timeline_event: LegalTimelineEvent }>>(`${this.apiUrl}/matters/${matterId}/timeline/${eventId}/documents/${documentId}`)
      .pipe(map(response => response.data.timeline_event));
  }

  checkForUpdates(matterId: string): Observable<LegalMatterCheckUpdatesResult> {
    return this.http
      .post<ApiResponse<LegalMatterCheckUpdatesResult>>(`${this.apiUrl}/matters/${matterId}/check-updates`, {})
      .pipe(map(response => response.data));
  }

  getSourceSnapshot(matterId: string): Observable<LegalMatterSourceSnapshot> {
    return this.http
      .get<ApiResponse<{ source_snapshot: LegalMatterSourceSnapshot }>>(`${this.apiUrl}/matters/${matterId}/source-snapshot`)
      .pipe(map(response => response.data.source_snapshot));
  }

  getMatterIntelligence(matterId: string): Observable<LegalMatterIntelligenceResponse> {
    return this.http
      .get<ApiResponse<LegalMatterIntelligenceResponse>>(`${this.apiUrl}/matters/${matterId}/intelligence-brief/latest`)
      .pipe(map(response => response.data));
  }

  refreshMatterIntelligence(
    matterId: string,
    payload: LegalMatterIntelligenceRefreshPayload = {}
  ): Observable<LegalMatterIntelligenceRefreshStatus> {
    return this.http
      .post<ApiResponse<LegalMatterIntelligenceRefreshStatus>>(`${this.apiUrl}/matters/${matterId}/intelligence-brief/refresh`, payload)
      .pipe(map(response => response.data));
  }

  listTimeline(matterId: string): Observable<LegalTimelineEvent[]> {
    return this.http
      .get<ApiResponse<{ timeline_events: LegalTimelineEvent[] }>>(`${this.apiUrl}/matters/${matterId}/timeline`)
      .pipe(map(response => response.data.timeline_events));
  }

  listObligations(matterId: string, includeDismissed = false): Observable<LegalObligation[]> {
    const params = includeDismissed ? new HttpParams().set('include_dismissed', 'true') : undefined;
    return this.http
      .get<ApiResponse<{ obligations: LegalObligation[] }>>(`${this.apiUrl}/matters/${matterId}/obligations`, { params })
      .pipe(map(response => response.data.obligations));
  }

  extractObligations(
    matterId: string,
    payload: ExtractLegalObligationsPayload
  ): Observable<LegalObligationExtractionRun> {
    return this.http
      .post<ApiResponse<LegalObligationExtractionRun>>(`${this.apiUrl}/matters/${matterId}/obligations/extract`, payload)
      .pipe(map(response => response.data));
  }

  reviewObligation(
    matterId: string,
    actionId: string,
    payload: ReviewLegalObligationPayload
  ): Observable<LegalObligation> {
    return this.http
      .post<ApiResponse<{ obligation: LegalObligation }>>(`${this.apiUrl}/matters/${matterId}/obligations/${actionId}/review`, payload)
      .pipe(map(response => response.data.obligation));
  }

  restoreObligation(matterId: string, actionId: string): Observable<LegalObligation> {
    return this.http
      .post<ApiResponse<{ obligation: LegalObligation }>>(`${this.apiUrl}/matters/${matterId}/obligations/${actionId}/restore`, {})
      .pipe(map(response => response.data.obligation));
  }

  linkObligationProofDocuments(
    matterId: string,
    actionId: string,
    payload: LinkLegalObligationProofDocumentsPayload
  ): Observable<LegalObligation> {
    return this.http
      .post<ApiResponse<{ obligation: LegalObligation }>>(`${this.apiUrl}/matters/${matterId}/obligations/${actionId}/proof-documents`, payload)
      .pipe(map(response => response.data.obligation));
  }

  unlinkObligationProofDocument(
    matterId: string,
    actionId: string,
    documentId: string
  ): Observable<LegalObligation> {
    return this.http
      .delete<ApiResponse<{ obligation: LegalObligation }>>(`${this.apiUrl}/matters/${matterId}/obligations/${actionId}/proof-documents/${documentId}`)
      .pipe(map(response => response.data.obligation));
  }

  logHearingOutcome(
    matterId: string,
    payload: LogLegalHearingOutcomePayload
  ): Observable<LegalHearingOutcomeResult> {
    return this.http
      .post<ApiResponse<LegalHearingOutcomeResult>>(`${this.apiUrl}/matters/${matterId}/timeline/post-hearing`, payload)
      .pipe(map(response => response.data));
  }

  listChangeSignals(matterId: string): Observable<LegalChangeSignal[]> {
    return this.http
      .get<ApiResponse<{ change_signals: LegalChangeSignal[] }>>(`${this.apiUrl}/matters/${matterId}/change-signals`)
      .pipe(map(response => response.data.change_signals));
  }

  reviewChangeSignal(
    matterId: string,
    changeId: string,
    payload: ReviewLegalChangeSignalPayload
  ): Observable<LegalChangeSignal> {
    return this.http
      .patch<ApiResponse<{ change_signal: LegalChangeSignal }>>(`${this.apiUrl}/matters/${matterId}/change-signals/${changeId}`, payload)
      .pipe(map(response => response.data.change_signal));
  }

  prepareReadinessPacket(matterId: string): Observable<LegalReadinessPacket> {
    return this.http
      .post<ApiResponse<{ packet: LegalReadinessPacket }>>(`${this.apiUrl}/matters/${matterId}/readiness/prepare`, {})
      .pipe(map(response => response.data.packet));
  }

  augmentReadinessPacket(matterId: string, basePacketId?: string | null): Observable<LegalReadinessPacket> {
    return this.http
      .post<ApiResponse<{ packet: LegalReadinessPacket }>>(`${this.apiUrl}/matters/${matterId}/readiness/augment`, {
        base_packet_id: basePacketId ?? null,
      })
      .pipe(map(response => response.data.packet));
  }

  getLatestReadinessPacket(matterId: string): Observable<LegalReadinessPacket | null> {
    return this.http
      .get<ApiResponse<{ packet: LegalReadinessPacket | null }>>(`${this.apiUrl}/matters/${matterId}/readiness/latest`)
      .pipe(map(response => response.data.packet));
  }
}
