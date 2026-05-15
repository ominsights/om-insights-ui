/**
 * Vertical route guard that verifies the requested domain matches the authenticated
 * business domain before loading domain-owned screens.
 */
import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { BusinessService } from '@core/services/business.service';

export function verticalDomainMatchGuard(domain: string): CanMatchFn {
  return () => {
    const businessService = inject(BusinessService);
    const router = inject(Router);
    const currentBusiness = businessService.currentBusiness();
    const fallback = router.createUrlTree(['/my/business']);

    if (currentBusiness) {
      return currentBusiness.domain === domain ? true : fallback;
    }

    return businessService.getMyBusiness().pipe(
      map(business => business?.domain === domain ? true : fallback),
      catchError(error => of(isServiceUnavailable(error) ? true : fallback))
    );
  };
}

function isServiceUnavailable(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'status' in error &&
    Number((error as { status?: unknown }).status) === 0
  );
}
