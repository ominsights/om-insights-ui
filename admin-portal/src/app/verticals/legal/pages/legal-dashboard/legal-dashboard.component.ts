import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CircleAlert,
  Download,
  FileText,
  Gavel,
  ListChecks,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  MessageSquareText,
  Scale,
  Search,
  ShieldCheck,
} from 'lucide-angular';
import {
  LegalDashboardMatterSummary,
  LegalDashboardObligationSummary,
  LegalDashboardSummary,
} from '../../models/legal-matter.model';
import { LegalMatterApiService } from '../../services/legal-matter-api.service';

type DashboardTone = 'rose' | 'amber' | 'blue' | 'emerald';

interface DashboardPriority {
  label: string;
  title: string;
  detail: string;
  meta?: string;
  actionLabel?: string;
  matterId?: string;
  courtName?: string | null;
  lastSyncedAt?: string | null;
  tone: DashboardTone;
  icon?: string;
}

interface ReadinessSignal {
  label: string;
  value: string | number;
  helper: string;
  icon: string;
  tone: DashboardTone | 'slate';
  route: string;
}

interface LegalAttentionItem {
  id: string;
  label: string;
  title: string;
  detail: string;
  meta: string;
  icon: string;
  matterId: string;
  tone: 'rose' | 'amber' | 'blue';
  sort: number;
}

function todayIso(): string {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString().slice(0, 10);
}

@Component({
  selector: 'app-legal-dashboard',
  standalone: true,
  imports: [FormsModule, RouterLink, NgClass, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({
        AlertTriangle,
        ArrowRight,
        Bell,
        BriefcaseBusiness,
        CalendarDays,
        Check,
        CircleAlert,
        Download,
        FileText,
        Gavel,
        ListChecks,
        MessageSquareText,
        Scale,
        Search,
        ShieldCheck,
      }),
    },
  ],
  templateUrl: './legal-dashboard.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalDashboardComponent implements OnInit {
  private readonly api = inject(LegalMatterApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly cnrInput = signal('');
  readonly summary = signal<LegalDashboardSummary | null>(null);
  readonly isLoading = signal(false);
  readonly error = signal('');

  readonly hasMatters = computed(() => (this.summary()?.matter_count ?? 0) > 0);
  readonly activeMatterCount = computed(() => this.summary()?.active_matter_count ?? 0);
  readonly activeMatterLabel = computed(() => {
    const count = this.activeMatterCount();
    return `${count} active matter${count === 1 ? '' : 's'}`;
  });

  readonly readinessSignals = computed<ReadinessSignal[]>(() => {
    const summary = this.summary();
    const coverage = summary?.coverage_gaps;
    const linkedOrders = coverage?.linked_order_pdfs ?? 0;
    const processedOrders = coverage?.processed_order_pdfs ?? 0;
    const coverageHelper = coverage?.matters_without_order_pdf
      ? `${coverage.matters_without_order_pdf} matter${coverage.matters_without_order_pdf === 1 ? '' : 's'} need order PDFs`
      : coverage?.unprocessed_order_pdfs
        ? `${coverage.unprocessed_order_pdfs} order PDF${coverage.unprocessed_order_pdfs === 1 ? '' : 's'} processing`
        : 'Source coverage';

    return [
      {
        label: 'Today',
        value: summary?.today.length ?? 0,
        helper: summary?.today.length ? 'Matter(s) listed' : 'No court work today',
        icon: 'calendar-days',
        tone: summary?.today.length ? 'blue' : 'emerald',
        route: '/my/business/vertical/legal/matters',
      },
      {
        label: 'Overdue',
        value: summary?.overdue_obligation_count ?? 0,
        helper: 'Verified directions',
        icon: summary?.overdue_obligation_count ? 'circle-alert' : 'check',
        tone: summary?.overdue_obligation_count ? 'rose' : 'slate',
        route: '/my/business/vertical/legal/matters',
      },
      {
        label: 'Review',
        value: (summary?.unreviewed_count ?? 0) + (summary?.court_updates_count ?? 0),
        helper: 'Updates + AI suggestions',
        icon: 'list-checks',
        tone: (summary?.unreviewed_count ?? 0) + (summary?.court_updates_count ?? 0) ? 'amber' : 'emerald',
        route: '/my/business/vertical/legal/matters',
      },
      {
        label: 'Orders analyzed',
        value: `${processedOrders}/${linkedOrders}`,
        helper: coverageHelper,
        icon: 'file-text',
        tone: linkedOrders && processedOrders === linkedOrders ? 'emerald' : linkedOrders ? 'amber' : 'slate',
        route: '/my/business/documents',
      },
    ];
  });

  readonly attentionQueue = computed<LegalAttentionItem[]>(() => {
    const summary = this.summary();
    if (!summary) return [];

    const overdue = summary.overdue_obligations.map((item, index) => ({
      id: item.action_id || `${item.matter_id}:overdue:${index}`,
      label: 'Overdue direction',
      title: item.matter_title,
      detail: item.lawyer_action || item.description,
      meta: item.days_overdue ? `${item.days_overdue} day${item.days_overdue === 1 ? '' : 's'} overdue` : this.dueDateLabel(item),
      icon: 'circle-alert',
      matterId: item.matter_id,
      tone: 'rose' as const,
      sort: index,
    }));

    const updates = summary.court_updates.map((item, index) => ({
      id: `${item.matter_id}:court-updates`,
      label: 'Court update',
      title: item.title,
      detail: 'Court changes are waiting for review before matter facts are updated.',
      meta: item.last_synced_at ? `Checked ${this.formatDateTime(item.last_synced_at)}` : 'Needs review',
      icon: 'bell',
      matterId: item.matter_id,
      tone: 'amber' as const,
      sort: 20 + index,
    }));

    const suggestions = summary.unreviewed_obligations.map((item, index) => ({
      id: item.action_id || `${item.matter_id}:suggestion:${index}`,
      label: 'AI suggestion',
      title: item.matter_title,
      detail: item.lawyer_action || item.description,
      meta: this.dueDateLabel(item),
      icon: 'list-checks',
      matterId: item.matter_id,
      tone: 'amber' as const,
      sort: 40 + index,
    }));

    return [...overdue, ...updates, ...suggestions]
      .sort((first, second) => first.sort - second.sort)
      .slice(0, 5);
  });

  readonly upcomingHearings = computed(() => this.summary()?.this_week.slice(0, 5) ?? []);

  readonly nextPriority = computed<DashboardPriority>(() => {
    const summary = this.summary();
    const todayMatters = summary?.today ?? [];
    if (todayMatters.length) {
      const firstMatter = todayMatters[0];
      return {
        label: 'Today',
        title: todayMatters.length === 1 ? firstMatter.title : `${todayMatters.length} matters listed today`,
        detail: todayMatters.length === 1
          ? `${firstMatter.court_name || 'Court not set'}${firstMatter.hearing_purpose ? ` · ${firstMatter.hearing_purpose}` : ''}`
          : 'Open today’s docket and prepare the matters before court.',
        meta: todayMatters.length === 1 ? this.formatDate(firstMatter.next_date) : `${todayMatters.length} listed matters`,
        actionLabel: 'Prepare',
        matterId: todayMatters.length === 1 ? firstMatter.matter_id : undefined,
        courtName: todayMatters.length === 1 ? firstMatter.court_name : null,
        lastSyncedAt: firstMatter.last_synced_at,
        tone: 'blue',
        icon: 'calendar-days',
      };
    }

    const topAttentionItem = this.attentionQueue()[0];
    if (topAttentionItem) {
      return {
        label: topAttentionItem.label,
        title: topAttentionItem.title,
        detail: topAttentionItem.detail,
        meta: topAttentionItem.meta,
        actionLabel: 'Open matter',
        matterId: topAttentionItem.matterId,
        tone: topAttentionItem.tone,
        icon: topAttentionItem.icon,
      };
    }

    const nextHearing = this.upcomingHearings()[0];
    if (nextHearing) {
      return {
        label: 'Next listed matter',
        title: nextHearing.title,
        detail: `${this.formatDate(nextHearing.next_date)} at ${nextHearing.court_name || 'Court not set'}`,
        meta: nextHearing.hearing_purpose || 'Prepare file',
        actionLabel: 'Prepare file',
        matterId: nextHearing.matter_id,
        courtName: nextHearing.court_name,
        lastSyncedAt: nextHearing.last_synced_at,
        tone: 'blue',
        icon: 'calendar-days',
      };
    }

    const coverage = summary?.coverage_gaps;
    if (coverage?.matters_without_order_pdf) {
      return {
        label: 'Coverage gap',
        title: `${coverage.matters_without_order_pdf} matter${coverage.matters_without_order_pdf === 1 ? '' : 's'} need order PDFs`,
        detail: 'Link the latest court order PDFs so preparation and extraction can analyze the record.',
        meta: `${coverage.processed_order_pdfs}/${coverage.linked_order_pdfs} order PDFs analyzed`,
        actionLabel: 'Review matters',
        tone: 'amber',
        icon: 'file-text',
      };
    }
    if (coverage?.unprocessed_order_pdfs) {
      return {
        label: 'Coverage gap',
        title: `${coverage.unprocessed_order_pdfs} order PDF${coverage.unprocessed_order_pdfs === 1 ? '' : 's'} still processing`,
        detail: 'Wait for processing to finish before relying on extraction or AI preparation for those orders.',
        meta: `${coverage.processed_order_pdfs}/${coverage.linked_order_pdfs} order PDFs analyzed`,
        actionLabel: 'Review documents',
        tone: 'amber',
        icon: 'file-text',
      };
    }
    if (coverage?.obligations_without_proof) {
      return {
        label: 'Proof gap',
        title: `${coverage.obligations_without_proof} obligation${coverage.obligations_without_proof === 1 ? '' : 's'} need proof links`,
        detail: 'Link filing or compliance proof where available so hearing preparation can show source-backed status.',
        meta: 'Verified directions without proof',
        actionLabel: 'Review obligations',
        tone: 'amber',
        icon: 'list-checks',
      };
    }

    const checkedMatterCount = summary?.summarized_matter_count ?? summary?.matter_count ?? 0;
    const checkedCopy = checkedMatterCount
      ? `All ${checkedMatterCount} matter${checkedMatterCount === 1 ? '' : 's'} checked.`
      : 'Your matter list was checked.';
    return {
      label: 'Workspace steady',
      title: 'No urgent legal work queued',
      detail: `No court work today, no overdue verified directions, and no court updates waiting for review. ${checkedCopy}`,
      meta: summary?.as_of ? `Checked ${this.formatDateTime(summary.as_of)}` : 'All matters checked',
      actionLabel: 'View matters',
      tone: 'emerald',
      icon: 'check',
    };
  });

  readonly priorityMatterSyncWarning = computed<string | null>(() => {
    const checkedAt = this.nextPriority().lastSyncedAt;
    if (!checkedAt) return null;
    const parsed = new Date(checkedAt).getTime();
    if (Number.isNaN(parsed)) return null;
    const ageDays = Math.max(0, Math.floor((Date.now() - parsed) / 86_400_000));
    if (ageDays <= 7) return null;
    return `Court data last checked ${ageDays} days ago. Sync before relying on this.`;
  });

  ngOnInit(): void {
    this.loadDashboardSummary();
  }

  loadDashboardSummary(): void {
    this.isLoading.set(true);
    this.error.set('');
    this.api.getDashboardSummary().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: summary => {
        this.summary.set(summary);
        this.isLoading.set(false);
      },
      error: () => {
        this.summary.set(null);
        this.error.set('Could not load legal dashboard summary.');
        this.isLoading.set(false);
      },
    });
  }

  importFromCnr(): void {
    const cnr = this.cnrInput().trim().toUpperCase();
    const queryParams = cnr ? { import: 'cnr', cnr } : { import: 'cnr' };
    void this.router.navigate(['/my/business/vertical/legal/matters'], { queryParams });
  }

  formatDate(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return 'No date';
    }

    try {
      return new Date(`${dateValue}T00:00:00`).toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateValue;
    }
  }

  formatDateTime(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return 'recently';
    }
    const parsed = new Date(dateValue);
    if (Number.isNaN(parsed.getTime())) {
      return dateValue;
    }
    const today = todayIso();
    const dateIso = parsed.toISOString().slice(0, 10);
    if (dateIso === today) {
      return 'today';
    }
    return parsed.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  priorityBriefClass(tone: DashboardPriority['tone']): string {
    if (tone === 'rose') {
      return 'border-rose-200 bg-rose-50';
    }
    if (tone === 'amber') {
      return 'border-amber-200 bg-amber-50';
    }
    if (tone === 'blue') {
      return 'border-blue-200 bg-blue-50';
    }
    return 'border-emerald-200 bg-emerald-50';
  }

  priorityAccentClass(tone: DashboardPriority['tone']): string {
    if (tone === 'rose') {
      return 'bg-rose-600';
    }
    if (tone === 'amber') {
      return 'bg-amber-500';
    }
    if (tone === 'blue') {
      return 'bg-blue-600';
    }
    return 'bg-emerald-600';
  }

  priorityIcon(tone: DashboardPriority['tone']): string {
    if (tone === 'emerald') {
      return 'check';
    }
    if (tone === 'blue') {
      return 'calendar-days';
    }
    return 'alert-triangle';
  }

  readinessClass(tone: ReadinessSignal['tone']): string {
    if (tone === 'rose') {
      return 'border-rose-200 bg-rose-50 text-rose-900';
    }
    if (tone === 'amber') {
      return 'border-amber-200 bg-amber-50 text-amber-900';
    }
    if (tone === 'blue') {
      return 'border-blue-200 bg-blue-50 text-blue-900';
    }
    if (tone === 'emerald') {
      return 'border-emerald-200 bg-emerald-50 text-emerald-900';
    }
    return 'border-slate-200 bg-slate-50 text-slate-800';
  }

  attentionItemClass(tone: LegalAttentionItem['tone']): string {
    if (tone === 'rose') {
      return 'border-rose-200 bg-rose-50 hover:border-rose-300';
    }
    if (tone === 'amber') {
      return 'border-amber-200 bg-amber-50 hover:border-amber-300';
    }
    return 'border-blue-200 bg-blue-50 hover:border-blue-300';
  }

  private dueDateLabel(item: LegalDashboardObligationSummary): string {
    return item.due_date ? `Due ${this.formatDate(item.due_date)}` : 'No due date';
  }
}
