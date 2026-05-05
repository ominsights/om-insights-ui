import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EntitlementDenial } from '@core/models/subscription.model';

const PLAN_LABELS: Record<string, string> = {
  free: 'Free',
  starter: 'Starter',
  professional: 'Professional',
  chambers: 'Chambers',
  enterprise: 'Enterprise',
};

@Component({
  selector: 'app-business-upgrade-prompt',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './upgrade-prompt.component.html',
  styleUrls: ['./upgrade-prompt.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BusinessUpgradePromptComponent {
  readonly denial = input<EntitlementDenial | null>(null);
  readonly titleOverride = input<string | null>(null);
  readonly contextCopy = input<string | null>(null);
  readonly dismissed = output<void>();

  readonly title = computed(() => {
    return this.titleOverride() || 'Plan limit reached';
  });

  readonly planLabel = computed(() => PLAN_LABELS[this.denial()?.current_plan ?? 'free'] ?? 'Current plan');
  readonly recommendedLabel = computed(() => {
    const plan = this.denial()?.recommended_plan;
    return plan ? PLAN_LABELS[plan] ?? plan : 'a higher plan';
  });
  readonly motivationalCopy = computed(() => {
    return this.contextCopy() || 'Your current plan has reached a workspace limit. Choose the next plan when you need more capacity.';
  });

  dismiss(): void {
    this.dismissed.emit();
  }
}
