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
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { catchError, filter, switchMap, take } from 'rxjs/operators';
import { AuthService } from '@core/services/auth.service';

/** Shared state across interceptor invocations (module-level singletons) */
let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<string | null>(null);

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => {
  const authService = inject(AuthService);
  const token = authService.getToken();

  // Skip auth header for auth endpoints
  const isAuthEndpoint = req.url.includes('/auth/login') ||
                         req.url.includes('/auth/register') ||
                         req.url.includes('/auth/refresh');

  // CE is a separate service — don't handle its 401s as BS token expiry.
  // CORS must be fixed at API Gateway / CE, not by depending on this header.
  const isContextEngineRequest = req.url.includes('/v1/context-engine');

  if (token && !isAuthEndpoint) {
    req = addToken(req, token);
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Only handle 401s for BS endpoints — never for CE or auth endpoints
      if (error.status === 401 && !isAuthEndpoint && !isContextEngineRequest && !req.url.includes('/auth/refresh')) {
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
  if (!isRefreshing) {
    // First 401 — initiate refresh
    isRefreshing = true;
    refreshTokenSubject.next(null); // Block queued requests

    return authService.refreshToken().pipe(
      switchMap(() => {
        const newToken = authService.getToken();
        isRefreshing = false;
        refreshTokenSubject.next(newToken); // Unblock queued requests
        return next(addToken(req, newToken!));
      }),
      catchError((refreshError) => {
        isRefreshing = false;
        refreshTokenSubject.next(null);
        authService.logout();
        return throwError(() => refreshError);
      })
    );
  } else {
    // Refresh already in progress — wait for it to complete, then retry
    return refreshTokenSubject.pipe(
      filter(token => token !== null),
      take(1),
      switchMap(token => next(addToken(req, token!)))
    );
  }
}
