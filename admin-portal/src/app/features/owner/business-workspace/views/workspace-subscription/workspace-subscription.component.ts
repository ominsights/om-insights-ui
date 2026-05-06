import { AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { filter, switchMap, take, timeout, timer } from 'rxjs';
import { PlanCode, PlanConfig } from '@core/models/subscription.model';
import { PaymentService } from '@core/services/payment.service';
import { RazorpayCheckoutService } from '@core/services/razorpay-checkout.service';
import { SubscriptionService } from '@core/services/subscription.service';
import { ToastService } from '@core/services/toast.service';
import { BusinessUsageMetersComponent } from '@shared/components/data-display/usage-meters/usage-meters.component';

@Component({
  selector: 'app-workspace-subscription',
  standalone: true,
  imports: [RouterLink, DatePipe, BusinessUsageMetersComponent],
  templateUrl: './workspace-subscription.component.html',
  styleUrls: ['./workspace-subscription.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceSubscriptionComponent implements OnInit, AfterViewInit {
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly paymentService = inject(PaymentService);
  private readonly razorpayCheckout = inject(RazorpayCheckoutService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly snapshot = this.subscriptionService.snapshot;
  readonly plans = this.subscriptionService.plans;
  readonly isLoading = this.subscriptionService.isLoading;
  readonly checkoutPlan = signal<PlanCode | null>(null);
  readonly activationPlan = signal<PlanCode | null>(null);
  private readonly planRank: Record<PlanCode, number> = {
    free: 0,
    starter: 1,
    professional: 2,
    chambers: 3,
    enterprise: 4,
  };

  readonly currentPlan = computed(() => {
    const current = this.snapshot()?.plan;
    return this.plans().find(plan => plan.plan_code === current) ?? null;
  });
  readonly usageLabels = computed(() => this.currentPlan()?.usage_labels ?? {});
  readonly usageUpgradeLabels = computed(() => this.currentPlan()?.usage_upgrade_labels ?? {});

  ngOnInit(): void {
    this.subscriptionService.loadPlans()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          this.toast.error({ title: 'Plans unavailable', message: 'Plan catalog could not be loaded.' });
        },
      });

    this.subscriptionService.loadSnapshot()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          this.toast.error({ title: 'Usage unavailable', message: 'Current usage details could not be loaded.' });
        },
      });
  }

  ngAfterViewInit(): void {
    if (this.route.snapshot.fragment === 'plans') {
      this.scrollToPlans();
    }

    this.route.fragment
      .pipe(
        filter(fragment => fragment === 'plans'),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.scrollToPlans());
  }

  price(plan: PlanConfig): string {
    if (plan.price_monthly_inr === null || plan.price_monthly_inr === undefined) {
      return 'Custom';
    }
    if (plan.price_monthly_inr === 0) {
      return 'Free';
    }
    return `INR ${plan.price_monthly_inr.toLocaleString('en-IN')}/month`;
  }

  annual(plan: PlanConfig): string {
    if (!plan.price_annual_inr) {
      return 'Annual by discussion';
    }
    return `INR ${plan.price_annual_inr.toLocaleString('en-IN')}/year`;
  }

  planPromise(plan: PlanConfig): string {
    return plan.plan_promise || 'Match plan capacity to your workflow';
  }

  planAction(plan: PlanConfig): string {
    if (plan.plan_code === this.snapshot()?.plan) return 'Current plan';
    if (plan.plan_code === 'enterprise') return 'Contact us';
    if (plan.plan_code === 'free') return 'Fallback plan';
    if (!this.isUpgrade(plan)) return 'Managed by cancellation';
    if (this.checkoutPlan() === plan.plan_code) return 'Opening checkout...';
    if (this.activationPlan() === plan.plan_code) return 'Activating...';
    return `Buy annual ${plan.display_name}`;
  }

  canCheckout(plan: PlanConfig): boolean {
    return this.isUpgrade(plan) &&
      plan.plan_code !== 'enterprise' &&
      !!plan.price_annual_inr &&
      !this.checkoutPlan() &&
      !this.activationPlan();
  }

  scrollToPlans(): void {
    requestAnimationFrame(() => {
      document.getElementById('plans')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  isUpgrade(plan: PlanConfig): boolean {
    const current = this.snapshot()?.plan ?? 'free';
    return this.planRank[plan.plan_code] > this.planRank[current];
  }

  startCheckout(plan: PlanConfig): void {
    if (!this.canCheckout(plan)) {
      if (plan.plan_code === 'enterprise') {
        this.toast.info({ title: 'Enterprise is sales-led', message: 'Enterprise checkout will stay assisted for now.' });
      }
      return;
    }

    this.checkoutPlan.set(plan.plan_code);
    this.paymentService.createCheckout({ plan_code: plan.plan_code, billing_cycle: 'annual' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: checkout => {
          void this.openCheckout(plan, checkout.checkout_options);
        },
        error: () => {
          this.checkoutPlan.set(null);
          this.toast.error({ title: 'Checkout unavailable', message: 'Could not create a secure checkout session.' });
        },
      });
  }

  limit(plan: PlanConfig, key: string): string {
    const value = plan.limits[key];
    if (value === true) return 'Yes';
    if (value === false) return 'No';
    if (value === -1) return 'Custom';
    if (key === 'storage_bytes' && typeof value === 'number') {
      return this.storage(value);
    }
    return `${value ?? 0}`;
  }

  limitLabel(plan: PlanConfig, key: string): string {
    return plan.limit_labels?.[key] ?? key.replaceAll('_', ' ');
  }

  planLimitKeys(plan: PlanConfig): string[] {
    return plan.limit_display_keys?.length ? plan.limit_display_keys : Object.keys(plan.limits);
  }

  rateLimit(plan: PlanConfig): string {
    const query = plan.rate_limits?.['query_per_minute'];
    if (!query) return 'Standard pace';
    return `${query}/min query burst`;
  }

  storage(bytes: number): string {
    const gb = bytes / (1024 * 1024 * 1024);
    if (gb >= 1) {
      return `${gb.toFixed(gb >= 10 ? 0 : 1)} GB`;
    }
    return `${Math.round(bytes / (1024 * 1024))} MB`;
  }

  grantText(): string | null {
    const grant = this.snapshot()?.active_grant;
    if (!grant) return null;
    const expiry = new Date(grant.expires_at);
    return `${grant.plan_code} ${grant.grant_type} access until ${expiry.toLocaleDateString('en-IN')}`;
  }

  private async openCheckout(plan: PlanConfig, checkoutOptions: Parameters<RazorpayCheckoutService['open']>[0]): Promise<void> {
    const result = await this.razorpayCheckout.open(checkoutOptions);
    this.checkoutPlan.set(null);
    if (result === 'unavailable') {
      this.toast.error({ title: 'Checkout could not open', message: 'Razorpay checkout script could not be loaded.' });
      return;
    }
    if (result === 'closed') {
      this.toast.info({ title: 'Checkout closed', message: 'Your plan is unchanged. You can try again anytime.' });
      return;
    }

    this.activationPlan.set(plan.plan_code);
    this.toast.info({ title: 'Payment received', message: 'We are confirming activation from the payment provider.' });
    this.pollForActivation(plan.plan_code);
  }

  private pollForActivation(planCode: PlanCode): void {
    timer(0, 2000)
      .pipe(
        switchMap(() => this.subscriptionService.loadSnapshot()),
        filter(snapshot => snapshot?.plan === planCode && snapshot.status === 'active'),
        take(1),
        timeout({ first: 30000 }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.activationPlan.set(null);
          this.toast.success({ title: 'Plan activated', message: 'Your paid workspace access is ready.' });
        },
        error: () => {
          this.activationPlan.set(null);
          this.toast.warning({
            title: 'Activation is still pending',
            message: 'Your previous plan is preserved while the backend waits for provider confirmation.',
          });
        },
      });
  }
}
