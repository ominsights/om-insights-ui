import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { finalize, tap } from 'rxjs/operators';
import { IdentityScopeService } from '@core/services/identity-scope.service';
import {
  ConfirmLegalMatterImportPayload,
  CreateLegalMatterPayload,
  ImportLegalMatterPreviewPayload,
  LegalChangeSignal,
  LegalMatter,
  LegalMatterImportConfirm,
  LegalMatterImportPreview,
  LegalMatterListParams,
  LegalMatterSourceSnapshot,
  LegalObligationReviewDecision,
  LegalObligation,
  LegalTimelineEvent,
  UpdateLegalMatterPayload,
} from '../models/legal-matter.model';
import { LegalMatterApiService } from '../services/legal-matter-api.service';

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
  private readonly _error = signal<string | null>(null);
  private readonly _importPreview = signal<LegalMatterImportPreview | null>(null);
  private readonly _sourceSnapshot = signal<LegalMatterSourceSnapshot | null>(null);
  private readonly _timeline = signal<LegalTimelineEvent[]>([]);
  private readonly _obligations = signal<LegalObligation[]>([]);
  private readonly _changeSignals = signal<LegalChangeSignal[]>([]);

  readonly matters = this._matters.asReadonly();
  readonly selectedMatter = this._selectedMatter.asReadonly();
  readonly total = this._total.asReadonly();
  readonly page = this._page.asReadonly();
  readonly pageSize = this._pageSize.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isSaving = this._isSaving.asReadonly();
  readonly isImporting = this._isImporting.asReadonly();
  readonly isSourceSnapshotLoading = this._isSourceSnapshotLoading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly importPreview = this._importPreview.asReadonly();
  readonly sourceSnapshot = this._sourceSnapshot.asReadonly();
  readonly timeline = this._timeline.asReadonly();
  readonly obligations = this._obligations.asReadonly();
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
          this._selectedMatter.set(matter);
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
        this._selectedMatter.set(matter);
        this._matters.update(matters => [matter, ...matters]);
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
        this._selectedMatter.set(matter);
        this._matters.update(matters => matters.map(item => item.matter_id === matter.matter_id ? matter : item));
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

  linkDocuments(matterId: string, linkedDocumentIds: string[]): Observable<LegalMatter> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.linkDocuments(matterId, { linked_document_ids: linkedDocumentIds }).pipe(
      tap(matter => {
        if (!this.identityScope.isCurrent(scope)) {
          return;
        }
        this._selectedMatter.set(matter);
        this._matters.update(matters => matters.map(item => item.matter_id === matter.matter_id ? matter : item));
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  loadSourceSnapshot(matterId: string): Observable<LegalMatterSourceSnapshot> {
    this._isSourceSnapshotLoading.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.getSourceSnapshot(matterId).pipe(
      tap(sourceSnapshot => {
        if (this.identityScope.isCurrent(scope)) {
          this._sourceSnapshot.set(sourceSnapshot);
        }
      }),
      finalize(() => this._isSourceSnapshotLoading.set(false))
    );
  }

  clearSourceSnapshot(): void {
    this._sourceSnapshot.set(null);
  }

  previewImportFromCnr(payload: ImportLegalMatterPreviewPayload): Observable<LegalMatterImportPreview> {
    this._isImporting.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.previewImportFromCnr(payload).pipe(
      tap(preview => {
        if (this.identityScope.isCurrent(scope)) {
          this._importPreview.set(preview);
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
        this._selectedMatter.set(result.matter);
        this._matters.update(matters => [result.matter, ...matters.filter(item => item.matter_id !== result.matter_id)]);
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
    this.api.listTimeline(matterId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: timeline => {
        if (this.identityScope.isCurrent(scope)) {
          this._timeline.set(timeline);
        }
      },
      error: () => {
        if (this.identityScope.isCurrent(scope)) {
          this._timeline.set([]);
        }
      },
    });
    this.api.listObligations(matterId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: obligations => {
        if (this.identityScope.isCurrent(scope)) {
          this._obligations.set(obligations);
        }
      },
      error: () => {
        if (this.identityScope.isCurrent(scope)) {
          this._obligations.set([]);
        }
      },
    });
    this.api.listChangeSignals(matterId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: changeSignals => {
        if (this.identityScope.isCurrent(scope)) {
          this._changeSignals.set(changeSignals);
        }
      },
      error: () => {
        if (this.identityScope.isCurrent(scope)) {
          this._changeSignals.set([]);
        }
      },
    });
  }

  reviewObligation(
    matterId: string,
    actionId: string,
    decision: LegalObligationReviewDecision
  ): Observable<LegalObligation> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.reviewObligation(matterId, actionId, { decision }).pipe(
      tap(updatedObligation => {
        if (!this.identityScope.isCurrent(scope)) {
          return;
        }
        this._obligations.update(obligations =>
          obligations.map(obligation =>
            obligation.action_id === updatedObligation.action_id ? updatedObligation : obligation
          )
        );
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  reviewChangeSignal(matterId: string, changeId: string, reviewed = true): Observable<LegalChangeSignal> {
    this._isSaving.set(true);
    this._error.set(null);
    const scope = this.identityScope.capture();

    return this.api.reviewChangeSignal(matterId, changeId, { reviewed }).pipe(
      tap(updatedSignal => {
        if (!this.identityScope.isCurrent(scope)) {
          return;
        }
        this._changeSignals.update(changeSignals =>
          changeSignals.map(changeSignal =>
            changeSignal.change_id === updatedSignal.change_id ? updatedSignal : changeSignal
          )
        );
      }),
      finalize(() => this._isSaving.set(false))
    );
  }
}
