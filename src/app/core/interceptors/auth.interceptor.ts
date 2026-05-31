/**
 * Auth Interceptor
 * Adds JWT token to outgoing HTTP requests.
 *
 * Token Refresh Strategy:
 * - When a 401 is received, the interceptor queues all concurrent failing requests
 *   and triggers a SINGLE token refresh. Once the refresh completes, all queued
 *   requests are retried with the new token.
 * - This prevents the "refresh storm" where N concurrent 401s trigger N refresh calls.
 */

import { HttpInterceptorFn, HttpRequest, HttpHandlerFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { BehaviorSubject, Observable, race, throwError } from 'rxjs';
import { catchError, filter, switchMap, take } from 'rxjs/operators';
import { AuthService } from '@core/services/auth.service';

/** Shared state across interceptor invocations (module-level singletons) */
let isRefreshing = false;
let refreshTokenSubject = new BehaviorSubject<string | null>(null);

export function resetAuthInterceptorForTests(): void {
  isRefreshing = false;
  refreshTokenSubject = new BehaviorSubject<string | null>(null);
}

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => {
  const authService = inject(AuthService);
  const token = authService.getToken();

  // Skip auth header for auth endpoints
  const isAuthEndpoint = req.url.includes('/auth/login') ||
                         req.url.includes('/auth/register') ||
                         req.url.includes('/auth/refresh');

  if (token && !isAuthEndpoint) {
    req = addToken(req, token);
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !isAuthEndpoint && !req.url.includes('/auth/refresh')) {
        return handle401Error(req, next, authService);
      }
      return throwError(() => error);
    })
  );
};

function addToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({
    setHeaders: { Authorization: `Bearer ${token}` }
  });
}

function handle401Error(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  authService: AuthService
): Observable<any> {
  const epochAt401 = authService.getAuthEpoch();
  if (!authService.getToken()) {
    return throwError(() => new Error('Auth scope unavailable during token refresh'));
  }

  if (!isRefreshing) {
    // First 401 — initiate refresh
    isRefreshing = true;
    refreshTokenSubject.next(null); // Block queued requests

    return authService.refreshToken().pipe(
      switchMap(() => {
        if (authService.getAuthEpoch() !== epochAt401) {
          isRefreshing = false;
          refreshTokenSubject.next(null);
          return throwError(() => new Error('Auth scope changed during token refresh'));
        }

        const newToken = authService.getToken();
        isRefreshing = false;
        refreshTokenSubject.next(newToken); // Unblock queued requests
        return next(addToken(req, newToken!));
      }),
      catchError((refreshError) => {
        isRefreshing = false;
        refreshTokenSubject.error(refreshError);
        refreshTokenSubject = new BehaviorSubject<string | null>(null);
        authService.logout();
        return throwError(() => refreshError);
      })
    );
  } else {
    // Refresh already in progress — wait for it to complete, then retry
    return race(
      refreshTokenSubject.pipe(
        filter(token => token !== null),
        take(1),
        switchMap(token => {
          if (authService.getAuthEpoch() !== epochAt401) {
            return throwError(() => new Error('Auth scope changed while waiting for token refresh'));
          }
          return next(addToken(req, token!));
        })
      ),
      authService.authEpoch$.pipe(
        filter(epoch => epoch !== epochAt401),
        take(1),
        switchMap(() => throwError(() => new Error('Auth scope changed while waiting for token refresh')))
      )
    );
  }
}
