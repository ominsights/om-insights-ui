/**
 * Dashboard Prefetch Service
 *
 * Best-effort warm path for Dashboard -> Ask AI. It coordinates existing
 * SessionService and ToolService caches without owning persistent state.
 * Every write still goes through the owning service's identity-scope guard.
 */

import { Injectable, inject } from '@angular/core';
import { EMPTY, Subject, forkJoin, merge, of, timer, Subscription } from 'rxjs';
import { catchError, finalize, switchMap, takeUntil, tap } from 'rxjs/operators';
import { BusinessService } from './business.service';
import { IdentityScopeService } from './identity-scope.service';
import { KnowledgeBaseService } from './knowledge-base.service';
import { SessionService } from './session.service';
import { ToolService } from './tool.service';

const DASHBOARD_PREFETCH_DELAY_MS = 1_000;

@Injectable({
  providedIn: 'root'
})
export class DashboardPrefetchService {
  private readonly businessService = inject(BusinessService);
  private readonly identityScope = inject(IdentityScopeService);
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly sessionService = inject(SessionService);
  private readonly toolService = inject(ToolService);

  private readonly cancelSubject = new Subject<void>();
  private prefetchSub: Subscription | null = null;
  private prefetchInFlight = false;

  constructor() {
    merge(
      this.identityScope.scopeChanged$,
      this.businessService.workspaceInvalidated$,
      this.toolService.toolCatalogInvalidated$,
      this.kbService.kbInvalidated$
    ).subscribe(() => this.cancelPrefetch());
  }

  schedulePrefetch(): void {
    this.cancelPrefetch();
    if (this.prefetchInFlight || !this.canPrefetchOnThisConnection()) {
      return;
    }

    const scope = this.identityScope.capture();
    this.prefetchSub = timer(DASHBOARD_PREFETCH_DELAY_MS).pipe(
      takeUntil(this.cancelSubject),
      switchMap(() => {
        if (!this.identityScope.isCurrent(scope)) {
          return EMPTY;
        }
        this.prefetchInFlight = true;
        return this.sessionService.loadSessions().pipe(
          takeUntil(this.identityScope.cancelWhenChanged(scope)),
          catchError(() => of([])),
          switchMap(sessions => {
            if (!this.identityScope.isCurrent(scope)) {
              return EMPTY;
            }
            const firstSession = sessions[0];
            const hydrate$ = firstSession
              ? this.sessionService.ensureSessionHydrated(firstSession.id).pipe(catchError(() => of(null)))
              : of(null);
            const tools$ = this.toolService.getToolCatalog().pipe(catchError(() => of(null)));
            return forkJoin([hydrate$, tools$]);
          }),
          tap(() => {
            if (!this.identityScope.isCurrent(scope)) {
              this.cancelPrefetch();
            }
          }),
          finalize(() => {
            this.prefetchInFlight = false;
          })
        );
      })
    ).subscribe({
      error: () => {
        this.prefetchInFlight = false;
      }
    });
  }

  cancelPrefetch(): void {
    this.cancelSubject.next();
    this.prefetchSub?.unsubscribe();
    this.prefetchSub = null;
    this.prefetchInFlight = false;
  }

  private canPrefetchOnThisConnection(): boolean {
    if (typeof navigator === 'undefined') {
      return true;
    }
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    if (!connection) {
      return true;
    }
    if (connection.saveData) {
      return false;
    }
    return connection.effectiveType !== '2g' && connection.effectiveType !== 'slow-2g';
  }
}
