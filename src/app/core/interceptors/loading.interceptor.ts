/**
 * Loading Interceptor
 * Global HTTP loading-bar owner. Shows LoadingService for page-level Business
 * Service calls and skips configured silent/background endpoints such as
 * sessions, auth refresh, query, storage checks, and document search.
 */

import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { SILENT_LOADING_URL_PATTERNS } from '@core/constants/api.constants';
import { LoadingService } from '@core/services/loading.service';

function isSilentRequest(url: string): boolean {
  return SILENT_LOADING_URL_PATTERNS.some(pattern => url.includes(pattern));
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
