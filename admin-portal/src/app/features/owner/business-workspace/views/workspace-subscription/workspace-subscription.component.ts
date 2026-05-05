import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PlanConfig } from '@core/models/subscription.model';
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
export class WorkspaceSubscriptionComponent implements OnInit {
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly snapshot = this.subscriptionService.snapshot;
  readonly plans = this.subscriptionService.plans;
  readonly isLoading = this.subscriptionService.isLoading;

  readonly currentPlan = computed(() => {
    const current = this.snapshot()?.plan;
    return this.plans().find(plan => plan.plan_code === current) ?? null;
  });
  readonly usageLabels = {
    active_matters: 'Active matters',
    ai_actions: 'AI actions',
    hearing_packets: 'Hearing packets',
    ai_exports: 'AI exports',
    storage_bytes: 'Storage',
    linked_documents: 'Documents',
    kb_entries: 'Knowledge entries',
    custom_tools: 'Custom tools',
  };
  readonly usageUpgradeLabels = {
    active_matters: 'View plans for more active matters',
    ai_actions: 'View plans for more AI actions',
    hearing_packets: 'View plans for more hearing packets',
    storage_bytes: 'View plans for more document storage',
    custom_tools: 'View plans to add custom tools',
  };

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
    switch (plan.plan_code) {
      case 'free':
        return 'Try one real matter-readiness loop';
      case 'starter':
        return 'Prepare up to 3 active matters';
      case 'professional':
        return 'Run your full solo practice with 25 active matters';
      case 'chambers':
        return 'Share matter readiness across a small team';
      case 'enterprise':
        return 'Custom access, seats, support, and controls';
      default:
        return 'Match plan capacity to your workflow';
    }
  }

  planAction(plan: PlanConfig): string {
    if (plan.plan_code === this.snapshot()?.plan) return 'Current plan';
    if (plan.plan_code === 'enterprise') return 'Contact us';
    return `Request ${plan.display_name}`;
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
}
