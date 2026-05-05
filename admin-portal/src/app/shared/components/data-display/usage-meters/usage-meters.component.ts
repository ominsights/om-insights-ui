import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UsageLimit } from '@core/models/subscription.model';

interface MeterRow {
  key: string;
  label: string;
  value: UsageLimit;
  display: string;
  resetLabel: string;
  upgradeText: string;
  percent: number;
  tone: 'ok' | 'warn' | 'danger';
}

const DEFAULT_LABELS: Record<string, string> = {
  active_matters: 'Active items',
  ai_actions: 'AI actions',
  hearing_packets: 'Prepared packets',
  ai_exports: 'AI exports',
  storage_bytes: 'Storage',
  linked_documents: 'Documents',
  kb_entries: 'Knowledge entries',
  custom_tools: 'Custom tools',
};

@Component({
  selector: 'app-business-usage-meters',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './usage-meters.component.html',
  styleUrls: ['./usage-meters.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BusinessUsageMetersComponent {
  readonly usage = input<Record<string, UsageLimit> | null>(null);
  readonly labels = input<Record<string, string>>({});
  readonly upgradeLabels = input<Record<string, string>>({});
  readonly compact = input(false);

  readonly rows = computed<MeterRow[]>(() => {
    const usage = this.usage() ?? {};
    const labels = this.labels();
    return Object.entries(usage).map(([key, value]) => {
      const percent = this.percent(value);
      return {
        key,
        label: labels[key] ?? DEFAULT_LABELS[key] ?? key.replaceAll('_', ' '),
        value,
        display: this.displayValue(key, value),
        resetLabel: value.reset_label || this.resetLabel(value),
        upgradeText: this.upgradeText(key),
        percent,
        tone: percent >= 90 ? 'danger' : percent >= 70 ? 'warn' : 'ok',
      };
    });
  });

  private percent(value: UsageLimit): number {
    if (value.limit === -1) return 0;
    if (value.limit <= 0) return value.used > 0 ? 100 : 0;
    return Math.min(Math.round((value.used / value.limit) * 100), 100);
  }

  private displayValue(key: string, value: UsageLimit): string {
    if (value.limit === -1) {
      return `${this.formatMetric(key, value.used)} / Unlimited`;
    }
    return `${this.formatMetric(key, value.used)} / ${this.formatMetric(key, value.limit)}`;
  }

  private resetLabel(value: UsageLimit): string {
    if (value.cycle_scope === 'daily') return 'Resets daily';
    if (value.cycle_scope === 'monthly') return 'Resets monthly';
    return 'Current workspace total';
  }

  private upgradeText(key: string): string {
    return this.upgradeLabels()[key] ?? 'View plans to increase this limit';
  }

  private formatMetric(key: string, value: number): string {
    if (key !== 'storage_bytes') {
      return `${value}`;
    }
    const gb = value / (1024 * 1024 * 1024);
    if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 0 : 1)} GB`;
    return `${Math.round(value / (1024 * 1024))} MB`;
  }
}
