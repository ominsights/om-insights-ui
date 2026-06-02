/**
 * Legal vertical matter store. It coordinates matter list/detail state, API calls,
 * loading/errors, and post-mutation refreshes for legal workspace pages.
 */
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, timer } from 'rxjs';
import { exhaustMap, finalize, map, switchMap, take, takeWhile, tap } from 'rxjs/operators';
import { IdentityScopeService, type IdentityScopeSnapshot } from '@core/services/identity-scope.service';
import {
  ConfirmLegalMatterImportPayload,
  CreateLegalMatterPayload,
  ImportLegalMatterPreviewPayload,
  ExtractLegalObligationsPayload,
  LegalChangeSignal,
  LegalHearingOutcomeResult,
  LegalMatter,
  LegalMatterCheckUpdatesResult,
  LegalMatterDocumentLink,
  LegalMatterDocumentRole,
  LegalMatterIntelligenceBrief,
  LegalMatterIntelligenceRefreshPayload,
  LegalMatterIntelligenceRefreshStatus,
  LegalMatterIntelligenceResponse,
  LegalMatterIntelligenceStatus,
  LegalMatterImportConfirm,
  LegalMatterImportPreview,
  LegalMatterImportPreviewResult,
  LegalMatterListParams,
  LegalMatterSourceSnapshot,
  LegalObligationReviewDecision,
  LegalObligation,
  LegalObligationExtractionRun,
  LegalReadinessPacket,
  LegalTimelineEvent,
  LinkLegalTimelineDocumentPayload,
  LogLegalHearingOutcomePayload,
  UpdateLegalMatterPayload,
  isLegalMatterImportPreview,
} from '../models/legal-matter.model';
import { LegalMatterApiService } from '../services/legal-matter-api.service';

const INTELLIGENCE_POLL_INTERVAL_MS = 5000;
const INTELLIGENCE_POLL_ATTEMPTS = 48;

@Injectable()
export class LegalMatterStore {
  private readonly api = inject(LegalMatterApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly identityScope = inject(IdentityScopeService);

  private readonly _matters = signal<LegalMatter[]>([]);
  private readonly _selectedMatter = signal<LegalMatter | null>(null);
  private readonly _total = signal(0);
  private readonly _page = signal(1);
  private readonly _pageSize = signal(25);
  private readonly _isLoading = signal(false);
  private readonly _isSaving = signal(false);
  private readonly _isImporting = signal(false);
  private readonly _isSourceSnapshotLoading = signal(false);
  private readonly _isReadinessLoading = signal(false);
  private readonly _isPreparingReadiness = signal(false);
  private readonly _isAugmentingReadiness = signal(false);
  private readonly _isIntelligenceLoading = signal(false);
  private readonly _isIntelligenceRefreshing = signal(false);
  private readonly _isCheckingUpdates = signal(false);
  private readonly _isLoggingHearing = signal(false);
  private readonly _isExtractingObligations = signal(false);
  private readonly _isWorkflowsLoading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _importPreview = signal<LegalMatterImportPreview | null>(null);
  private readonly _sourceSnapshot = signal<LegalMatterSourceSnapshot | null>(null);
  private readonly _readinessPacket = signal<LegalReadinessPacket | null>(null);
  private readonly _intelligenceBrief = signal<LegalMatterIntelligenceBrief | null>(null);
  private readonly _intelligenceStatus = signal<LegalMatterIntelligenceStatus | null>(null);
  private readonly _intelligenceRefresh = signal<LegalMatterIntelligenceRefreshStatus | null>(null);
  private readonly _intelligenceError = signal<string | null>(null);
  private readonly _timeline = signal<LegalTimelineEvent[]>([]);
  private readonly _obligations = signal<LegalObligation[]>([]);
  private readonly _dismissedObligations = signal<LegalObligation[]>([]);
  private readonly _lastExtractionRun = signal<LegalObligationExtractionRun | null>(null);
  private readonly _changeSignals = signal<LegalChangeSignal[]>([]);
  private intelligenceLoadToken = 0;
  private intelligenceRefreshToken = 0;
  private intelligencePollToken = 0;

  readonly matters = this._matters.asReadonly();
  readonly selectedMatter = this._selectedMatter.asReadonly();
  readonly total = this._total.asReadonly();
  readonly page = this._page.asReadonly();
  readonly pageSize = this._pageSize.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isSaving = this._isSaving.asReadonly();
  readonly isImporting = this._isImporting.asReadonly();
  readonly isSourceSnapshotLoading = this._isSourceSnapshotLoading.asReadonly();
  readonly isReadinessLoading = this._isReadinessLoading.asReadonly();
  readonly isPreparingReadiness = this._isPreparingReadiness.asReadonly();
  readonly isAugmentingReadiness = this._isAugmentingReadiness.asReadonly();
  readonly isIntelligenceLoading = this._isIntelligenceLoading.asReadonly();
  readonly isIntelligenceRefreshing = this._isIntelligenceRefreshing.asReadonly();
  readonly isCheckingUpdates = this._isCheckingUpdates.asReadonly();
  readonly isLoggingHearing = this._isLoggingHearing.asReadonly();
  readonly isExtractingObligations = this._isExtractingObligations.asReadonly();
  readonly isWorkflowsLoading = this._isWorkflowsLoading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly importPreview = this._importPreview.asReadonly();
  readonly sourceSnapshot = this._sourceSnapshot.asReadonly();
  readonly readinessPacket = this._readinessPacket.asReadonly();
  readonly intelligenceBrief = this._intelligenceBrief.asReadonly();
  readonly intelligenceStatus = this._intelligenceStatus.asReadonly();
  readonly intelligenceRefresh = this._intelligenceRefresh.asReadonly();
  readonly intelligenceError = this._intelligenceError.asReadonly();
  readonly timeline = this._timeline.asReadonly();
  readonly obligations = this._obligations.asReadonly();
  readonly dismissedObligations = this._dismissedObligations.asReadonly();
  readonly lastExtractionRun = this._lastExtractionRun.asReadonly();
  readonly changeSignals = this._changeSignals.asReadonly();

  loadMatters(params: LegalMatterListParams = {}): void {
    this._isLoading.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    this.api.listMatters(params).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this._isLoading.set(false))
    ).subscribe({
      next: response => {
        if (!this.identityScope.isCurrent(scope)) {
          return;
        }
        this._matters.set(response.matters);
        this._total.set(response.total);
        this._page.set(response.page);
        this._pageSize.set(response.page_size);
      },
      error: () => {
        if (!this.identityScope.isCurrent(scope)) {
          return;
        }
        this._matters.set([]);
        this._total.set(0);
        this._error.set('Failed to load legal matters');
      },
    });
  }

  loadMatter(matterId: string): Observable<LegalMatter> {
    this._isLoading.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.getMatter(matterId).pipe(
      tap(matter => {
        if (this.identityScope.isCurrent(scope)) {
          this.setSelectedMatter(matter);
        }
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  createMatter(payload: CreateLegalMatterPayload): Observable<LegalMatter> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.createMatter(payload).pipe(
      tap(matter => {
        if (!this.identityScope.isCurrent(scope)) {
          return;
        }
        this.setSelectedMatter(matter, { upsertList: true });
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  updateMatter(matterId: string, payload: UpdateLegalMatterPayload): Observable<LegalMatter> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.updateMatter(matterId, payload).pipe(
      tap(matter => {
        if (!this.identityScope.isCurrent(scope)) {
          return;
        }
        this.setSelectedMatter(matter);
        this._readinessPacket.set(null);
        this.loadMatterIntelligence(matterId);
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  deleteMatter(matterId: string): Observable<void> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.deleteMatter(matterId).pipe(
      tap(() => {
        if (!this.identityScope.isCurrent(scope)) {
          return;
        }
        this._selectedMatter.set(null);
        this._matters.update(matters => matters.filter(item => item.matter_id !== matterId));
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  linkDocuments(matterId: string, linkedDocuments: LegalMatterDocumentLink[]): Observable<LegalMatter> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.linkDocuments(matterId, {
      linked_document_ids: linkedDocuments.map(document => document.document_id),
      linked_documents: linkedDocuments,
    }).pipe(
      tap(matter => {
        if (!this.identityScope.isCurrent(scope)) {
          return;
        }
        this.setSelectedMatter(matter);
        this._readinessPacket.set(null);
        this.loadMatterIntelligence(matterId);
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  linkTimelineDocument(
    matterId: string,
    eventId: string,
    payload: LinkLegalTimelineDocumentPayload
  ): Observable<LegalTimelineEvent> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.linkTimelineDocument(matterId, eventId, payload).pipe(
      tap(event => {
        if (!this.isCurrentMatter(scope, matterId)) {
          return;
        }
        this._timeline.update(timeline => timeline.map(item => item.event_id === event.event_id ? event : item));
        this.applyTimelineDocumentLinkToMatter(matterId, payload.document_id, payload.role ?? 'order');
        this._readinessPacket.set(null);
        this.loadMatterIntelligence(matterId);
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  unlinkTimelineDocument(matterId: string, eventId: string, documentId: string): Observable<LegalTimelineEvent> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.unlinkTimelineDocument(matterId, eventId, documentId).pipe(
      tap(event => {
        if (!this.isCurrentMatter(scope, matterId)) {
          return;
        }
        this._timeline.update(timeline => timeline.map(item => item.event_id === event.event_id ? event : item));
        this._readinessPacket.set(null);
        this.loadMatterIntelligence(matterId);
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  checkForUpdates(matterId: string): Observable<LegalMatterCheckUpdatesResult> {
    this._isCheckingUpdates.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.checkForUpdates(matterId).pipe(
      tap(result => {
        if (!this.isCurrentMatter(scope, matterId)) {
          return;
        }
        this.setSelectedMatter(result.matter);
        this._readinessPacket.set(null);
        this.loadMatterIntelligence(matterId);
      }),
      finalize(() => this._isCheckingUpdates.set(false))
    );
  }

  loadSourceSnapshot(matterId: string): Observable<LegalMatterSourceSnapshot> {
    this._isSourceSnapshotLoading.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.getSourceSnapshot(matterId).pipe(
      tap(sourceSnapshot => {
        if (this.isCurrentMatter(scope, matterId)) {
          this._sourceSnapshot.set(sourceSnapshot);
        }
      }),
      finalize(() => this._isSourceSnapshotLoading.set(false))
    );
  }

  clearSourceSnapshot(): void {
    this._sourceSnapshot.set(null);
  }

  clearMatterDetail(): void {
    this.intelligenceLoadToken += 1;
    this.intelligenceRefreshToken += 1;
    this.intelligencePollToken += 1;
    this._selectedMatter.set(null);
    this._isIntelligenceLoading.set(false);
    this._isIntelligenceRefreshing.set(false);
    this._isWorkflowsLoading.set(false);
    this._sourceSnapshot.set(null);
    this._readinessPacket.set(null);
    this._intelligenceBrief.set(null);
    this._intelligenceStatus.set(null);
    this._intelligenceRefresh.set(null);
    this._intelligenceError.set(null);
    this._timeline.set([]);
    this._obligations.set([]);
    this._dismissedObligations.set([]);
    this._changeSignals.set([]);
  }

  previewImportFromCnr(payload: ImportLegalMatterPreviewPayload): Observable<LegalMatterImportPreviewResult> {
    this._isImporting.set(true);
    this._error.set(null);
    this._importPreview.set(null);
    const scope = this.identityScope.capture();

    return this.api.previewImportFromCnr(payload).pipe(
      tap(result => {
        if (this.identityScope.isCurrent(scope)) {
          this._importPreview.set(isLegalMatterImportPreview(result) ? result : null);
        }
      }),
      finalize(() => this._isImporting.set(false))
    );
  }

  checkImportRefresh(refreshSnapshotId: string): Observable<LegalMatterImportPreviewResult> {
    this._isImporting.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.checkImportRefresh(refreshSnapshotId).pipe(
      tap(result => {
        if (this.identityScope.isCurrent(scope)) {
          this._importPreview.set(isLegalMatterImportPreview(result) ? result : null);
        }
      }),
      finalize(() => this._isImporting.set(false))
    );
  }

  confirmImportFromCnr(payload: ConfirmLegalMatterImportPayload): Observable<LegalMatterImportConfirm> {
    this._isImporting.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.confirmImportFromCnr(payload).pipe(
      tap(result => {
        if (!this.identityScope.isCurrent(scope)) {
          return;
        }
        this.setSelectedMatter(result.matter, { upsertList: true });
        this._importPreview.set(null);
      }),
      finalize(() => this._isImporting.set(false))
    );
  }

  clearImportPreview(): void {
    this._importPreview.set(null);
  }

  loadMatterWorkflows(matterId: string): void {
    const scope = this.identityScope.capture();
    this._isWorkflowsLoading.set(true);
    let pendingRequests = 3;
    const finish = (): void => {
      pendingRequests -= 1;
      if (pendingRequests <= 0 && this.isCurrentMatter(scope, matterId)) {
        this._isWorkflowsLoading.set(false);
      }
    };
    this.api.listTimeline(matterId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: timeline => {
        if (this.isCurrentMatter(scope, matterId)) {
          this._timeline.set(timeline);
        }
        finish();
      },
      error: () => {
        if (this.isCurrentMatter(scope, matterId)) {
          this._timeline.set([]);
        }
        finish();
      },
    });
    this.api.listObligations(matterId, true).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: obligations => {
        if (this.isCurrentMatter(scope, matterId)) {
          this.setObligationLists(obligations);
        }
        finish();
      },
      error: () => {
        if (this.isCurrentMatter(scope, matterId)) {
          this._obligations.set([]);
          this._dismissedObligations.set([]);
        }
        finish();
      },
    });
    this.api.listChangeSignals(matterId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: changeSignals => {
        if (this.isCurrentMatter(scope, matterId)) {
          this._changeSignals.set(changeSignals);
        }
        finish();
      },
      error: () => {
        if (this.isCurrentMatter(scope, matterId)) {
          this._changeSignals.set([]);
        }
        finish();
      },
    });
  }

  loadLatestReadinessPacket(matterId: string): void {
    this._isReadinessLoading.set(true);
    const scope = this.identityScope.capture();

    this.api.getLatestReadinessPacket(matterId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this._isReadinessLoading.set(false))
    ).subscribe({
      next: packet => {
        if (this.isCurrentMatter(scope, matterId)) {
          this._readinessPacket.set(packet);
        }
      },
      error: () => {
        if (this.isCurrentMatter(scope, matterId)) {
          this._readinessPacket.set(null);
        }
      },
    });
  }

  loadMatterIntelligence(matterId: string, options: { pollPending?: boolean } = { pollPending: true }): void {
    const loadToken = ++this.intelligenceLoadToken;
    this._isIntelligenceLoading.set(true);
    this._intelligenceError.set(null);
    const scope = this.identityScope.capture();

    this.api.getMatterIntelligence(matterId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        if (this.intelligenceLoadToken === loadToken && this.isCurrentMatter(scope, matterId)) {
          this._isIntelligenceLoading.set(false);
        }
      })
    ).subscribe({
      next: response => {
        if (this.intelligenceLoadToken !== loadToken || !this.isCurrentMatter(scope, matterId)) {
          return;
        }
        this.applyMatterIntelligence(response);
        if (options.pollPending !== false && this.shouldPollMatterIntelligence(response)) {
          this.pollMatterIntelligence(matterId, scope, ++this.intelligencePollToken);
        }
      },
      error: () => {
        if (this.intelligenceLoadToken === loadToken && this.isCurrentMatter(scope, matterId)) {
          this._intelligenceError.set('Could not load matter intelligence brief');
        }
      },
    });
  }

  refreshMatterIntelligence(
    matterId: string,
    payload: LegalMatterIntelligenceRefreshPayload = {}
  ): Observable<LegalMatterIntelligenceResponse> {
    const refreshToken = ++this.intelligenceRefreshToken;
    this._isIntelligenceRefreshing.set(true);
    this._intelligenceError.set(null);
    const scope = this.identityScope.capture();

    return this.api.refreshMatterIntelligence(matterId, payload).pipe(
      tap(refresh => {
        if (this.intelligenceRefreshToken === refreshToken && this.isCurrentMatter(scope, matterId)) {
          this._intelligenceRefresh.set(refresh);
        }
      }),
      switchMap(() => this.api.getMatterIntelligence(matterId)),
      tap(response => {
        if (this.intelligenceRefreshToken !== refreshToken || !this.isCurrentMatter(scope, matterId)) {
          return;
        }
        this.applyMatterIntelligence(response);
        if (this.shouldPollMatterIntelligence(response)) {
          this.pollMatterIntelligence(matterId, scope, ++this.intelligencePollToken);
        }
      }),
      finalize(() => {
        if (this.intelligenceRefreshToken === refreshToken && this.isCurrentMatter(scope, matterId)) {
          this._isIntelligenceRefreshing.set(false);
        }
      })
    );
  }

  prepareReadinessPacket(matterId: string): Observable<LegalReadinessPacket> {
    this._isPreparingReadiness.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.prepareReadinessPacket(matterId).pipe(
      tap(packet => {
        if (this.isCurrentMatter(scope, matterId)) {
          this._readinessPacket.set(packet);
        }
      }),
      finalize(() => this._isPreparingReadiness.set(false))
    );
  }

  augmentReadinessPacket(matterId: string, basePacketId?: string | null): Observable<LegalReadinessPacket> {
    this._isAugmentingReadiness.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.augmentReadinessPacket(matterId, basePacketId).pipe(
      tap(packet => {
        if (this.isCurrentMatter(scope, matterId)) {
          this._readinessPacket.set(packet);
        }
      }),
      finalize(() => this._isAugmentingReadiness.set(false))
    );
  }

  reviewObligation(
    matterId: string,
    actionId: string,
    decision: LegalObligationReviewDecision,
    extra: { description?: string; review_note?: string } = {}
  ): Observable<LegalObligation> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.reviewObligation(matterId, actionId, { decision, ...extra }).pipe(
      tap(updatedObligation => {
        if (!this.isCurrentMatter(scope, matterId)) {
          return;
        }
        this.upsertReviewedObligation(updatedObligation);
        this._readinessPacket.set(null);
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  extractObligations(
    matterId: string,
    payload: ExtractLegalObligationsPayload
  ): Observable<LegalObligationExtractionRun> {
    this._isExtractingObligations.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.extractObligations(matterId, payload).pipe(
      tap(run => {
        if (this.isCurrentMatter(scope, matterId)) {
          this._lastExtractionRun.set(run);
        }
      }),
      switchMap(run =>
        this.api.listObligations(matterId, true).pipe(
          tap(obligations => {
            if (this.isCurrentMatter(scope, matterId)) {
              this.setObligationLists(obligations);
              this._readinessPacket.set(null);
            }
          }),
          map(() => run)
        )
      ),
      finalize(() => this._isExtractingObligations.set(false))
    );
  }

  restoreObligation(matterId: string, actionId: string): Observable<LegalObligation> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.restoreObligation(matterId, actionId).pipe(
      tap(restoredObligation => {
        if (!this.isCurrentMatter(scope, matterId)) {
          return;
        }
        this._dismissedObligations.update(obligations =>
          obligations.filter(obligation => obligation.action_id !== restoredObligation.action_id)
        );
        this._obligations.update(obligations => this.upsertObligation(obligations, restoredObligation));
        this._readinessPacket.set(null);
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  linkObligationProofDocuments(
    matterId: string,
    actionId: string,
    proofDocumentIds: string[]
  ): Observable<LegalObligation> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.linkObligationProofDocuments(matterId, actionId, { proof_document_ids: proofDocumentIds }).pipe(
      tap(updatedObligation => {
        if (!this.isCurrentMatter(scope, matterId)) {
          return;
        }
        this._obligations.update(obligations =>
          obligations.map(obligation =>
            obligation.action_id === updatedObligation.action_id ? updatedObligation : obligation
          )
        );
        this._readinessPacket.set(null);
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  logHearingOutcome(matterId: string, payload: LogLegalHearingOutcomePayload): Observable<LegalHearingOutcomeResult> {
    this._isLoggingHearing.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.logHearingOutcome(matterId, payload).pipe(
      tap(result => {
        if (!this.isCurrentMatter(scope, matterId)) {
          return;
        }
        this.setSelectedMatter(result.matter);
        this._timeline.update(timeline => {
          const eventId = result.timeline_event.event_id;
          if (!eventId || !timeline.some(event => event.event_id === eventId)) {
            return [...timeline, result.timeline_event];
          }
          return timeline.map(event => event.event_id === eventId ? result.timeline_event : event);
        });
        this._obligations.update(obligations => {
          const sourceEventId = result.timeline_event.event_id;
          const incomingIds = new Set(
            result.obligation_candidates
              .map(candidate => candidate.action_id)
              .filter((candidateId): candidateId is string => Boolean(candidateId))
          );
          const retained = obligations.filter(obligation => {
            if (obligation.action_id && incomingIds.has(obligation.action_id)) {
              return false;
            }
            return !(sourceEventId && obligation.source_event_id === sourceEventId && obligation.action_type === 'post_hearing_direction');
          });
          return [...retained, ...result.obligation_candidates];
        });
        this._readinessPacket.set(null);
        this.loadMatterIntelligence(matterId);
      }),
      finalize(() => this._isLoggingHearing.set(false))
    );
  }

  reviewChangeSignal(matterId: string, changeId: string, reviewed = true): Observable<LegalChangeSignal> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.reviewChangeSignal(matterId, changeId, { reviewed }).pipe(
      tap(updatedSignal => {
        if (!this.isCurrentMatter(scope, matterId)) {
          return;
        }
        this._changeSignals.update(changeSignals =>
          changeSignals.map(changeSignal =>
            changeSignal.change_id === updatedSignal.change_id ? updatedSignal : changeSignal
          )
        );
        this.refreshSelectedMatterChangeSignalSummary();
        this._readinessPacket.set(null);
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  private applyMatterIntelligence(response: LegalMatterIntelligenceResponse): void {
    this._intelligenceBrief.set(response.brief ?? null);
    this._intelligenceStatus.set(response.status ?? null);
    this._intelligenceRefresh.set(response.refresh ?? null);
    this._intelligenceError.set(null);
    this.syncSelectedMatterIntelligenceState(response);
  }

  private pollMatterIntelligence(matterId: string, scope: IdentityScopeSnapshot, pollToken: number): void {
    let lastResponse: LegalMatterIntelligenceResponse | null = null;
    timer(INTELLIGENCE_POLL_INTERVAL_MS, INTELLIGENCE_POLL_INTERVAL_MS).pipe(
      take(INTELLIGENCE_POLL_ATTEMPTS),
      exhaustMap(() => this.api.getMatterIntelligence(matterId)),
      takeWhile(response =>
        this.intelligencePollToken === pollToken &&
        this.isCurrentMatter(scope, matterId) &&
        this.shouldPollMatterIntelligence(response),
        true
      ),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: response => {
        lastResponse = response;
        if (this.intelligencePollToken === pollToken && this.isCurrentMatter(scope, matterId)) {
          this.applyMatterIntelligence(response);
        }
      },
      error: () => {
        if (this.intelligencePollToken === pollToken && this.isCurrentMatter(scope, matterId)) {
          this._intelligenceError.set('Matter intelligence refresh is still pending');
        }
      },
      complete: () => {
        if (
          lastResponse &&
          this.intelligencePollToken === pollToken &&
          this.isCurrentMatter(scope, matterId) &&
          this.shouldPollMatterIntelligence(lastResponse)
        ) {
          this._intelligenceError.set('Matter intelligence is taking longer than expected. Try again in a minute.');
        }
      },
    });
  }

  private syncSelectedMatterIntelligenceState(response: LegalMatterIntelligenceResponse): void {
    const matter = this._selectedMatter();
    if (!matter) {
      return;
    }
    const briefMatterId = response.brief?.matter_id;
    if (briefMatterId && briefMatterId !== matter.matter_id) {
      return;
    }
    const refresh = response.refresh;
    this.setSelectedMatter({
      ...matter,
      brief_source_status: refresh?.brief_source_status ?? matter.brief_source_status,
      pending_brief_source_delta_count: refresh?.reviewable_source_delta_count
        ?? refresh?.source_delta_count
        ?? matter.pending_brief_source_delta_count,
      last_intelligence_brief_refreshed_at: response.brief?.generated_at
        ?? response.status?.completed_at
        ?? matter.last_intelligence_brief_refreshed_at,
    });
  }

  private shouldPollMatterIntelligence(response: LegalMatterIntelligenceResponse): boolean {
    const runStatus = response.status?.run_status;
    const refreshStatus = response.refresh?.refresh_status;
    return runStatus === 'queued'
      || runStatus === 'pending'
      || refreshStatus === 'queued'
      || refreshStatus === 'running'
      || refreshStatus === 'in_progress'
      || refreshStatus === 'processing';
  }

  private isCurrentMatter(scope: IdentityScopeSnapshot, matterId: string): boolean {
    return this.identityScope.isCurrent(scope) && this._selectedMatter()?.matter_id === matterId;
  }

  private setSelectedMatter(matter: LegalMatter, options: { upsertList?: boolean } = {}): void {
    this._selectedMatter.set(matter);
    this._matters.update(matters => {
      const exists = matters.some(item => item.matter_id === matter.matter_id);
      if (exists) {
        return matters.map(item => item.matter_id === matter.matter_id ? matter : item);
      }
      return options.upsertList ? [matter, ...matters] : matters;
    });
  }

  private applyTimelineDocumentLinkToMatter(
    matterId: string,
    documentId: string,
    role: LegalMatterDocumentRole
  ): void {
    const matter = this._selectedMatter();
    if (!matter || matter.matter_id !== matterId) {
      return;
    }
    const linkedDocumentLinks = matter.linked_document_links ?? [];
    if (linkedDocumentLinks.some(link => link.document_id === documentId)) {
      return;
    }
    this.setSelectedMatter({
      ...matter,
      linked_document_ids: [...new Set([...(matter.linked_document_ids ?? []), documentId])],
      linked_document_links: [
        ...linkedDocumentLinks,
        { document_id: documentId, role },
      ],
    });
  }

  private refreshSelectedMatterChangeSignalSummary(): void {
    const matter = this._selectedMatter();
    if (!matter) {
      return;
    }
    const unreviewedSignals = this._changeSignals()
      .filter(signal => signal.is_new_since_last_review === true);
    const latestChangeSignalAt = unreviewedSignals
      .map(signal => signal.detected_at)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null;
    this.setSelectedMatter({
      ...matter,
      unreviewed_change_signal_count: unreviewedSignals.length,
      latest_change_signal_at: latestChangeSignalAt,
    });
  }

  private setObligationLists(obligations: LegalObligation[]): void {
    this._obligations.set(obligations.filter(obligation => !this.isDismissedObligation(obligation)));
    this._dismissedObligations.set(obligations.filter(obligation => this.isDismissedObligation(obligation)));
  }

  private upsertReviewedObligation(updatedObligation: LegalObligation): void {
    if (this.isDismissedObligation(updatedObligation)) {
      this._obligations.update(obligations =>
        obligations.filter(obligation => obligation.action_id !== updatedObligation.action_id)
      );
      this._dismissedObligations.update(obligations => this.upsertObligation(obligations, updatedObligation));
      return;
    }
    this._dismissedObligations.update(obligations =>
      obligations.filter(obligation => obligation.action_id !== updatedObligation.action_id)
    );
    this._obligations.update(obligations => this.upsertObligation(obligations, updatedObligation));
  }

  private upsertObligation(obligations: LegalObligation[], updatedObligation: LegalObligation): LegalObligation[] {
    if (!updatedObligation.action_id) {
      return obligations;
    }
    const exists = obligations.some(obligation => obligation.action_id === updatedObligation.action_id);
    if (!exists) {
      return [...obligations, updatedObligation];
    }
    return obligations.map(obligation =>
      obligation.action_id === updatedObligation.action_id ? updatedObligation : obligation
    );
  }

  private isDismissedObligation(obligation: LegalObligation): boolean {
    const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
    return ['dismissed', 'rejected', 'ignored'].includes(reviewStatus);
  }
}
