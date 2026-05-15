/**
 * Plan & Usage state service. It loads Business Service plan catalogs, subscription
 * snapshots, usage data, and emits plan-change events for workspace cache refresh.
 */
import { Injectable, effect, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, Subject, catchError, finalize, map, of, takeUntil, tap, throwError } from 'rxjs';
import { environment } from '@env';
import {
  ApiEnvelope,
  EntitlementDenial,
  PlanConfig,
  SubscriptionSnapshot,
  SubscriptionUsageSnapshot,
} from '@core/models/subscription.model';
import { IdentityScopeService } from './identity-scope.service';

@Injectable({ providedIn: 'root' })
export class SubscriptionService {
  private readonly http = inject(HttpClient);
  private readonly identityScope = inject(IdentityScopeService);
  private readonly apiUrl = environment.apiUrl;

  private readonly _snapshot = signal<SubscriptionSnapshot | null>(null);
  private readonly _plans = signal<PlanConfig[]>([]);
  private readonly _isLoading = signal(false);
  private readonly planChangedSubject = new Subject<SubscriptionSnapshot | null>();
  private _activeScopeKey = this.identityScope.scopeKey();

  readonly snapshot = this._snapshot.asReadonly();
  readonly plans = this._plans.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly planChanged$ = this.planChangedSubject.asObservable();

  constructor() {
    effect(() => {
      const scopeKey = this.identityScope.scopeKey();
      if (scopeKey === this._activeScopeKey) {
        return;
      }

      this._activeScopeKey = scopeKey;
      this._snapshot.set(null);
      this._plans.set([]);
      this._isLoading.set(false);
      this.planChangedSubject.next(null);
    }, { allowSignalWrites: true });
  }

  loadSnapshot(): Observable<SubscriptionSnapshot | null> {
    const scope = this.identityScope.capture();
    this._isLoading.set(true);
    return this.http
      .get<ApiEnvelope<SubscriptionSnapshot>>(`${this.apiUrl}/businesses/me/subscription`)
      .pipe(
        takeUntil(this.identityScope.cancelWhenChanged(scope)),
        map(response => response.data),
        tap(snapshot => {
          if (!this.identityScope.isCurrent(scope)) {
            return;
          }
          const previous = this._snapshot();
          this._snapshot.set(snapshot);
          if (this.didPlanStateChange(previous, snapshot)) {
            this.planChangedSubject.next(snapshot);
          }
        }),
        catchError(error => {
          if (this.identityScope.isCurrent(scope)) {
            const previous = this._snapshot();
            this._snapshot.set(null);
            if (previous) {
              this.planChangedSubject.next(null);
            }
          }
          return error?.status === 404 ? of(null) : throwError(() => error);
        }),
        finalize(() => {
          if (this.identityScope.isCurrent(scope)) {
            this._isLoading.set(false);
          }
        })
      );
  }

  loadPlans(): Observable<PlanConfig[]> {
    const scope = this.identityScope.capture();
    return this.http
      .get<ApiEnvelope<{ plans: PlanConfig[] }>>(`${this.apiUrl}/businesses/me/plans`)
      .pipe(
        takeUntil(this.identityScope.cancelWhenChanged(scope)),
        map(response => response.data.plans),
        tap(plans => {
          if (this.identityScope.isCurrent(scope)) {
            this._plans.set(plans);
          }
        }),
        catchError(error => {
          if (this.identityScope.isCurrent(scope)) {
            this._plans.set([]);
          }
          return throwError(() => error);
        })
      );
  }

  loadUsage(): Observable<SubscriptionUsageSnapshot> {
    const scope = this.identityScope.capture();
    return this.http
      .get<ApiEnvelope<SubscriptionUsageSnapshot>>(`${this.apiUrl}/businesses/me/usage`)
      .pipe(
        takeUntil(this.identityScope.cancelWhenChanged(scope)),
        map(response => response.data)
      );
  }

  extractEntitlementDenial(error: unknown): EntitlementDenial | null {
    if (!(error instanceof HttpErrorResponse)) {
      return null;
    }
    const detail = error.error?.detail ?? error.error?.error ?? error.error;
    if (detail?.code === 'ENTITLEMENT_LIMIT_REACHED') {
      return detail as EntitlementDenial;
    }
    const domainDetails = detail?.code === 'BS-ENT-001' ? detail.details : null;
    return domainDetails?.code === 'ENTITLEMENT_LIMIT_REACHED'
      ? domainDetails as EntitlementDenial
      : null;
  }

  refresh(): void {
    this.loadSnapshot().subscribe({ error: () => undefined });
  }

  private didPlanStateChange(previous: SubscriptionSnapshot | null, next: SubscriptionSnapshot): boolean {
    if (!previous) {
      return false;
    }
    return previous.plan !== next.plan ||
      previous.status !== next.status ||
      previous.renews_at !== next.renews_at ||
      previous.active_grant?.grant_id !== next.active_grant?.grant_id;
  }
}
