/**
 * Legal matter intelligence brief panel. It renders the BS-owned durable matter
 * summary, refresh state, source warnings, and lawyer action signals inside the
 * Legal matter Overview tab.
 */
import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  BookOpen,
  Check,
  FileText,
  LoaderCircle,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  RefreshCw,
  Scale,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-angular';
import {
  LegalMatterIntelligenceBrief,
  LegalMatterIntelligenceItem,
  LegalMatterIntelligenceRefreshStatus,
  LegalMatterIntelligenceStatus,
} from '../../models/legal-matter.model';

@Component({
  selector: 'app-matter-intelligence-brief',
  standalone: true,
  imports: [NgClass, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({
        BookOpen,
        Check,
        FileText,
        LoaderCircle,
        RefreshCw,
        Scale,
        ShieldCheck,
        TriangleAlert,
      }),
    },
  ],
  templateUrl: './matter-intelligence-brief.component.html',
  styleUrl: './matter-intelligence-brief.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatterIntelligenceBriefComponent {
  readonly brief = input<LegalMatterIntelligenceBrief | null>(null);
  readonly status = input<LegalMatterIntelligenceStatus | null>(null);
  readonly refresh = input<LegalMatterIntelligenceRefreshStatus | null>(null);
  readonly loading = input(false);
  readonly refreshing = input(false);
  readonly error = input<string | null>(null);
  readonly refreshRequested = output<void>();

  readonly hasBrief = computed(() => Boolean(this.brief()));
  readonly isPending = computed(() => ['queued', 'pending'].includes(this.status()?.run_status ?? ''));
  readonly canRefresh = computed(() => Boolean(this.refresh()?.can_refresh) && !this.refreshing() && !this.loading());
  readonly refreshTone = computed(() => {
    const mode = this.refresh()?.refresh_mode;
    if (mode === 'court_refresh_required') return 'court';
    if (mode === 'research_refresh_suggested') return 'research';
    if (this.refresh()?.summary_delta_status === 'has_delta') return 'delta';
    return 'current';
  });

  generatedLabel(): string {
    const value = this.brief()?.generated_at;
    if (!value) return 'Not generated yet';
    return `Generated ${this.formatDateTime(value)}`;
  }

  refreshLabel(): string {
    const refresh = this.refresh();
    if (!refresh) return 'Checking sources';
    if (refresh.refresh_mode === 'court_refresh_required') {
      return this.countLabel(refresh.court_signal_count || refresh.new_delta_count, 'court signal') || 'Court record changed';
    }
    if (refresh.refresh_mode === 'research_refresh_suggested') {
      return 'Research review suggested';
    }
    if (refresh.summary_delta_status === 'has_delta') {
      return this.countLabel(refresh.new_delta_count || refresh.new_source_count, 'new source') || 'New sources available';
    }
    return 'Brief current';
  }

  emptyStateText(): string {
    const runStatus = this.status()?.run_status;
    if (runStatus === 'queued' || runStatus === 'pending') {
      return 'Matter intelligence is being prepared from court records and source-backed research.';
    }
    if (runStatus === 'failed') {
      return 'Matter intelligence could not be prepared. Try again after checking the source material.';
    }
    return 'Matter intelligence will appear after import completes.';
  }

  itemTitle(item: LegalMatterIntelligenceItem): string {
    return item.label || item.text;
  }

  itemDetail(item: LegalMatterIntelligenceItem): string {
    if (item.label && item.detail) return item.detail;
    if (item.label && item.text !== item.label) return item.text;
    return item.detail || '';
  }

  sourceRefLabel(ref: Record<string, unknown> | string): string {
    if (typeof ref === 'string') return ref;
    return String(ref['label'] || ref['title'] || ref['source_id'] || ref['locator'] || 'Source');
  }

  warningMessage(warning: Record<string, unknown>): string {
    return String(warning['message'] || warning['detail'] || warning['code'] || 'Review before relying.');
  }

  severityClass(severity: string | null | undefined): string {
    const value = (severity || '').toLowerCase();
    if (value === 'high' || value === 'critical') return 'border-rose-200 bg-rose-50 text-rose-800';
    if (value === 'medium') return 'border-amber-200 bg-amber-50 text-amber-800';
    return 'border-slate-200 bg-slate-50 text-slate-700';
  }

  refreshChipClass(): string {
    const tone = this.refreshTone();
    if (tone === 'court') return 'border-amber-200 bg-amber-50 text-amber-800';
    if (tone === 'research') return 'border-sky-200 bg-sky-50 text-sky-800';
    if (tone === 'delta') return 'border-indigo-200 bg-indigo-50 text-indigo-800';
    return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  }

  onRefresh(): void {
    if (!this.canRefresh()) return;
    this.refreshRequested.emit();
  }

  private formatDateTime(value: string): string {
    const normalized = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}Z`;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private countLabel(count: number, singular: string): string {
    if (!count) return '';
    return `${count} ${singular}${count === 1 ? '' : 's'}`;
  }
}
