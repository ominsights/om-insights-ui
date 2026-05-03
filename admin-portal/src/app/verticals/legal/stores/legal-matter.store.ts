import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { finalize, tap } from 'rxjs/operators';
import {
  CreateLegalMatterPayload,
  LegalMatter,
  LegalMatterListParams,
  UpdateLegalMatterPayload,
} from '../models/legal-matter.model';
import { LegalMatterApiService } from '../services/legal-matter-api.service';

@Injectable()
export class LegalMatterStore {
  private readonly api = inject(LegalMatterApiService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _matters = signal<LegalMatter[]>([]);
  private readonly _selectedMatter = signal<LegalMatter | null>(null);
  private readonly _total = signal(0);
  private readonly _page = signal(1);
  private readonly _pageSize = signal(25);
  private readonly _isLoading = signal(false);
  private readonly _isSaving = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly matters = this._matters.asReadonly();
  readonly selectedMatter = this._selectedMatter.asReadonly();
  readonly total = this._total.asReadonly();
  readonly page = this._page.asReadonly();
  readonly pageSize = this._pageSize.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isSaving = this._isSaving.asReadonly();
  readonly error = this._error.asReadonly();

  loadMatters(params: LegalMatterListParams = {}): void {
    this._isLoading.set(true);
    this._error.set(null);

    this.api.listMatters(params).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this._isLoading.set(false))
    ).subscribe({
      next: response => {
        this._matters.set(response.matters);
        this._total.set(response.total);
        this._page.set(response.page);
        this._pageSize.set(response.page_size);
      },
      error: () => {
        this._matters.set([]);
        this._total.set(0);
        this._error.set('Failed to load legal matters');
      },
    });
  }

  loadMatter(matterId: string): Observable<LegalMatter> {
    this._isLoading.set(true);
    this._error.set(null);

    return this.api.getMatter(matterId).pipe(
      tap(matter => this._selectedMatter.set(matter)),
      finalize(() => this._isLoading.set(false))
    );
  }

  createMatter(payload: CreateLegalMatterPayload): Observable<LegalMatter> {
    this._isSaving.set(true);
    this._error.set(null);

    return this.api.createMatter(payload).pipe(
      tap(matter => {
        this._selectedMatter.set(matter);
        this._matters.update(matters => [matter, ...matters]);
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  updateMatter(matterId: string, payload: UpdateLegalMatterPayload): Observable<LegalMatter> {
    this._isSaving.set(true);
    this._error.set(null);

    return this.api.updateMatter(matterId, payload).pipe(
      tap(matter => {
        this._selectedMatter.set(matter);
        this._matters.update(matters => matters.map(item => item.matter_id === matter.matter_id ? matter : item));
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  deleteMatter(matterId: string): Observable<void> {
    this._isSaving.set(true);
    this._error.set(null);

    return this.api.deleteMatter(matterId).pipe(
      tap(() => {
        this._selectedMatter.set(null);
        this._matters.update(matters => matters.filter(item => item.matter_id !== matterId));
      }),
      finalize(() => this._isSaving.set(false))
    );
  }
}
