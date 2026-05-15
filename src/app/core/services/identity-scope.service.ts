/**
 * Identity Scope Service
 *
 * Central guardrail for tenant/user-safe UI state. Long-running HTTP calls can
 * capture the current scope before they start, cancel on scope changes, and
 * verify the captured scope before writing into root signals or local caches.
 */

import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { filter } from 'rxjs/operators';
import { AuthService } from './auth.service';

export interface IdentityScopeSnapshot {
  key: string;
  version: number;
  userId: string;
  businessId: string;
}

@Injectable({
  providedIn: 'root'
})
export class IdentityScopeService {
  private readonly authService = inject(AuthService);
  private readonly _scopeKey = signal(this.computeScopeKey());
  private readonly _scopeVersion = signal(0);
  private readonly scopeChangedSubject = new Subject<IdentityScopeSnapshot>();

  readonly scopeKey = this._scopeKey.asReadonly();
  readonly scopeVersion = this._scopeVersion.asReadonly();
  readonly snapshot = computed(() => this.capture());
  readonly scopeChanged$ = this.scopeChangedSubject.asObservable();

  constructor() {
    effect(() => {
      const nextKey = this.computeScopeKey();
      if (nextKey === this._scopeKey()) {
        return;
      }

      this._scopeKey.set(nextKey);
      this._scopeVersion.update(version => version + 1);
      this.scopeChangedSubject.next(this.capture());
    }, { allowSignalWrites: true });
  }

  capture(): IdentityScopeSnapshot {
    const user = this.authService.currentUser();
    return {
      key: this._scopeKey(),
      version: this._scopeVersion(),
      userId: this.safePart(user?.id || user?.email || 'anonymous'),
      businessId: this.safePart(user?.business_id || 'no_business')
    };
  }

  isCurrent(scope: IdentityScopeSnapshot): boolean {
    return scope.key === this._scopeKey() && scope.version === this._scopeVersion();
  }

  cancelWhenChanged(scope: IdentityScopeSnapshot): Observable<IdentityScopeSnapshot> {
    return this.scopeChanged$.pipe(
      filter(current => current.key !== scope.key || current.version !== scope.version)
    );
  }

  storageSuffix(): string {
    const scope = this.capture();
    return `${scope.userId}:${scope.businessId}`;
  }

  private computeScopeKey(): string {
    const user = this.authService.currentUser();
    return `${this.safePart(user?.id || user?.email || 'anonymous')}::${this.safePart(user?.business_id || 'no_business')}`;
  }

  private safePart(value: string): string {
    return String(value).trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_') || 'unknown';
  }
}
