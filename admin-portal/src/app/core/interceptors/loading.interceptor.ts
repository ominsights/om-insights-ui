/**
 * Loading Interceptor
 * Shows loading indicator during HTTP requests.
 *
 * Skips background/silent requests that shouldn't trigger the global loading bar:
 * - Session save/sync (fire-and-forget)
 * - Storage usage checks (stat cards)
 * - Token refresh (handled silently)
 */

import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { LoadingService } from '@core/services/loading.service';

/** URL fragments that should NOT trigger the global loading bar */
const SILENT_URL_PATTERNS = [
  '/sessions/',       // Session save/load (background sync)
  '/sessions',        // Session list/create
  '/auth/refresh',    // Token refresh (silent)
  '/me/storage',      // Storage usage (stat card, non-blocking)
  '/context-engine',  // AI queries (chat has its own "Thinking..." indicator)
  '/query',           // Business service proxy for AI queries
  '/documents/search', // Document picker search (inline spinner)
];

function isSilentRequest(url: string): boolean {
  return SILENT_URL_PATTERNS.some(pattern => url.includes(pattern));
}

export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  const loadingService = inject(LoadingService);

  if (isSilentRequest(req.url)) {
    return next(req);
  }

  loadingService.show();

  return next(req).pipe(
    finalize(() => {
      loadingService.hide();
    })
  );
};
