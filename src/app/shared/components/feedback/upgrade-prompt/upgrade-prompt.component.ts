/**
 * Generic upgrade prompt shown after backend entitlement denials. It renders the
 * recommended plan/action context without deciding entitlement truth locally.
 */
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EntitlementDenial } from '@core/models/subscription.model';
import { SubscriptionService } from '@core/services/subscription.service';

@Component({
  selector: 'app-business-upgrade-prompt',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './upgrade-prompt.component.html',
  styleUrls: ['./upgrade-prompt.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BusinessUpgradePromptComponent {
  private readonly subscriptionService = inject(SubscriptionService);

  readonly denial = input<EntitlementDenial | null>(null);
  readonly titleOverride = input<string | null>(null);
  readonly contextCopy = input<string | null>(null);
  readonly planLabels = input<Record<string, string>>({});
  readonly dismissed = output<void>();
  readonly catalogPlanLabels = computed(() =>
    Object.fromEntries(this.subscriptionService.plans().map(plan => [plan.plan_code, plan.display_name]))
  );

  readonly title = computed(() => {
    return this.titleOverride() || 'Plan limit reached';
  });

  readonly planLabel = computed(() => this.labelForPlan(this.denial()?.current_plan ?? 'free') ?? 'Current plan');
  readonly recommendedLabel = computed(() => {
    const plan = this.denial()?.recommended_plan;
    return plan ? this.labelForPlan(plan) : 'a higher plan';
  });
  readonly motivationalCopy = computed(() => {
    return this.contextCopy() || 'Your current plan has reached a workspace limit. Choose the next plan when you need more capacity.';
  });

  dismiss(): void {
    this.dismissed.emit();
  }

  private labelForPlan(plan: string): string {
    return this.planLabels()[plan] ??
      this.catalogPlanLabels()[plan] ??
      plan.replaceAll('_', ' ').replace(/\b\w/g, char => char.toUpperCase());
  }
}
