/**
 * Vertical Default Redirect Component
 * Routes /my/business/vertical to the first implemented vertical workspace
 * for the authenticated business domain, or back to My Business when the
 * domain has no vertical package yet.
 */
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BusinessService } from '@core/services/business.service';
import { workspaceVerticalNavForDomain } from './vertical-manifest';

@Component({
  selector: 'app-vertical-default-redirect',
  standalone: true,
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerticalDefaultRedirectComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const currentBusiness = this.businessService.currentBusiness();
    if (currentBusiness) {
      this.redirectForDomain(currentBusiness.domain);
      return;
    }

    this.businessService.getMyBusiness().pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: business => this.redirectForDomain(business?.domain),
      error: () => this.redirectForDomain(null),
    });
  }

  private redirectForDomain(domain: string | null | undefined): void {
    const target = workspaceVerticalNavForDomain(domain)[0]?.path || '/my/business';
    void this.router.navigateByUrl(target, { replaceUrl: true });
  }
}
