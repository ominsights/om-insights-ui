/**
 * Loading Interceptor
 * Shows loading indicator during HTTP requests
 */

import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { LoadingService } from '@core/services/loading.service';

export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  const loadingService = inject(LoadingService);
  
  // Start loading
  loadingService.show();
  
  return next(req).pipe(
    finalize(() => {
      // Hide loading when request completes
      loadingService.hide();
    })
  );
};
