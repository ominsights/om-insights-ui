/**
 * Legal vertical dashboard. It summarizes legal workspace attention, recent matter
 * activity, and navigation into legal-owned matter workflows.
 */
import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '@core/services/toast.service';
import {
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CircleAlert,
  Download,
  FileText,
  ListChecks,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  MessageSquareText,
  Scale,
} from 'lucide-angular';
import {
  LegalDashboardMatterSummary,
  LegalDashboardObligationSummary,
  LegalDashboardSummary,
  LogLegalHearingOutcomePayload,
} from '../../models/legal-matter.model';
import { LegalMatterApiService } from '../../services/legal-matter-api.service';
import { LegalMatterStore } from '../../stores/legal-matter.store';
import { QuickCaptureSheetComponent } from '../../components/quick-capture-sheet/quick-capture-sheet.component';
import { WeekCalendarStripComponent } from '../../components/week-calendar-strip/week-calendar-strip.component';
import { legalCourtDateIsoFromDate, legalCourtTodayIso } from '../../utils/court-date-display.util';

type DashboardTone = 'slate';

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
  tone: 'slate';
  sort: number;
}

@Component({
  selector: 'app-legal-dashboard',
  standalone: true,
  imports: [RouterLink, NgClass, LucideAngularModule, QuickCaptureSheetComponent, WeekCalendarStripComponent],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({
        ArrowRight,
        Bell,
        BriefcaseBusiness,
        CalendarDays,
        Check,
        CircleAlert,
        Download,
        FileText,
        ListChecks,
        MessageSquareText,
        Scale,
      }),
    },
  ],
  templateUrl: './legal-dashboard.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalDashboardComponent implements OnInit {
  private readonly api = inject(LegalMatterApiService);
  readonly store = inject(LegalMatterStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);

  readonly summary = signal<LegalDashboardSummary | null>(null);
  readonly isLoading = signal(false);
  readonly error = signal('');
  readonly selectedWeekDate = signal<string | null>(null);
  readonly quickCaptureMatter = signal<LegalDashboardMatterSummary | null>(null);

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
    return [
      {
        label: 'Today',
        value: summary?.today.length ?? 0,
        tone: 'slate',
        route: '/my/business/vertical/legal/matters',
      },
      {
        label: 'Past dates',
        value: summary?.stale_listing_count ?? 0,
        tone: 'slate',
        route: '/my/business/vertical/legal/matters',
      },
      {
        label: 'Review',
        value: (summary?.unreviewed_count ?? 0) + (summary?.court_updates_count ?? 0),
        tone: 'slate',
        route: '/my/business/vertical/legal/matters',
      },
      {
        label: 'Orders analyzed',
        value: `${processedOrders}/${linkedOrders}`,
        tone: 'slate',
        route: '/my/business/documents',
      },
    ];
  });

  readonly attentionQueue = computed<LegalAttentionItem[]>(() => {
    const summary = this.summary();
    if (!summary) return [];

    const overdue = summary.overdue_obligations.map((item, index) => ({
      id: item.action_id || `${item.matter_id}:overdue:${index}`,
      label: 'Confirmed overdue direction',
      title: item.matter_title,
      detail: item.lawyer_action || item.description,
      meta: item.days_overdue ? `${item.days_overdue} day${item.days_overdue === 1 ? '' : 's'} overdue` : this.dueDateLabel(item),
      icon: 'circle-alert',
      matterId: item.matter_id,
      tone: 'slate' as const,
      sort: index,
    }));

    const updates = summary.court_updates.map((item, index) => ({
      id: `${item.matter_id}:court-updates`,
      label: 'Court update',
      title: item.title,
      detail: 'Latest court check found updated record details.',
      meta: 'Updated record',
      icon: 'bell',
      matterId: item.matter_id,
      tone: 'slate' as const,
      sort: 20 + index,
    }));

    const staleListings = summary.stale_listings.map((item, index) => ({
      id: `${item.matter_id}:stale-listing`,
      label: 'Past listed date',
      title: item.title,
      detail: item.sync_status === 'provider_unavailable'
        ? `Checked record still shows ${this.formatDate(item.next_date)}. Last court check failed.`
        : `Checked record still shows ${this.formatDate(item.next_date)}.`,
      meta: item.sync_status === 'provider_unavailable'
        ? 'Last check failed'
        : (item.last_synced_at ? `Checked ${this.formatDateTime(item.last_synced_at)}` : 'Needs sync'),
      icon: 'calendar-days',
      matterId: item.matter_id,
      tone: 'slate' as const,
      sort: 30 + index,
    }));

    const suggestions = summary.unreviewed_obligations.map((item, index) => ({
      id: item.action_id || `${item.matter_id}:suggestion:${index}`,
      label: 'Direction candidate',
      title: item.matter_title,
      detail: item.lawyer_action || item.description,
      meta: this.dueDateLabel(item),
      icon: 'list-checks',
      matterId: item.matter_id,
      tone: 'slate' as const,
      sort: 50 + index,
    }));

    return [...overdue, ...updates, ...staleListings, ...suggestions]
      .sort((first, second) => first.sort - second.sort)
      .slice(0, 5);
  });

  readonly upcomingHearings = computed(() => {
    const summary = this.summary();
    if (!summary) {
      return [];
    }
    const selectedDate = this.selectedWeekDate();
    const seen = new Set<string>();
    return [...summary.today, ...summary.this_week, ...summary.upcoming]
      .filter(matter => !selectedDate || matter.next_date === selectedDate)
      .filter(matter => {
        if (seen.has(matter.matter_id)) {
          return false;
        }
        seen.add(matter.matter_id);
        return true;
      })
      .slice(0, 5);
  });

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
          : 'Open the listed matters and check the latest cause list before acting.',
        meta: todayMatters.length === 1 ? this.formatDate(firstMatter.next_date) : `${todayMatters.length} listed matters`,
        actionLabel: 'Open matter',
        matterId: todayMatters.length === 1 ? firstMatter.matter_id : undefined,
        courtName: todayMatters.length === 1 ? firstMatter.court_name : null,
        lastSyncedAt: firstMatter.last_synced_at,
        tone: 'slate',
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
        meta: nextHearing.hearing_purpose || 'Listed date',
        actionLabel: 'Open matter',
        matterId: nextHearing.matter_id,
        courtName: nextHearing.court_name,
        lastSyncedAt: nextHearing.last_synced_at,
        tone: 'slate',
        icon: 'calendar-days',
      };
    }

    const coverage = summary?.coverage_gaps;
    if (coverage?.matters_without_order_pdf) {
      return {
        label: 'Coverage gap',
        title: `${coverage.matters_without_order_pdf} matter${coverage.matters_without_order_pdf === 1 ? '' : 's'} need order PDFs`,
        detail: 'Link the latest court order PDFs so preparation can include the record.',
        meta: `${coverage.processed_order_pdfs}/${coverage.linked_order_pdfs} order PDFs analyzed`,
        actionLabel: 'Review matters',
        tone: 'slate',
        icon: 'file-text',
      };
    }
    if (coverage?.unprocessed_order_pdfs) {
      return {
        label: 'Coverage gap',
        title: `${coverage.unprocessed_order_pdfs} order PDF${coverage.unprocessed_order_pdfs === 1 ? '' : 's'} still processing`,
        detail: 'Direction preparation can start after the linked order text is ready.',
        meta: `${coverage.processed_order_pdfs}/${coverage.linked_order_pdfs} order PDFs analyzed`,
        actionLabel: 'Review documents',
        tone: 'slate',
        icon: 'file-text',
      };
    }
    if (coverage?.obligations_without_proof) {
      return {
        label: 'Proof gap',
        title: `${coverage.obligations_without_proof} obligation${coverage.obligations_without_proof === 1 ? '' : 's'} need proof links`,
        detail: 'Link filing or compliance proof where available so preparation can show checked status.',
        meta: 'Checked directions without proof',
        actionLabel: 'Review obligations',
        tone: 'slate',
        icon: 'list-checks',
      };
    }

    const checkedMatterCount = summary?.summarized_matter_count ?? summary?.matter_count ?? 0;
    const checkedCopy = checkedMatterCount
      ? `All ${checkedMatterCount} matter${checkedMatterCount === 1 ? '' : 's'} checked.`
      : 'Your matter list was checked.';
    return {
      label: 'Checked records',
      title: 'No listed action found',
      detail: `No listed dates today, no confirmed overdue directions, and no court updates found in checked records. ${checkedCopy}`,
      meta: summary?.as_of ? `Checked ${this.formatDateTime(summary.as_of)}` : 'All matters checked',
      actionLabel: 'View matters',
      tone: 'slate',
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
    return `Court data last checked ${ageDays} days ago. Sync for the latest view.`;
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

  openQuickCapture(matter: LegalDashboardMatterSummary): void {
    this.quickCaptureMatter.set(matter);
  }

  closeQuickCapture(): void {
    this.quickCaptureMatter.set(null);
  }

  isTodayMatter(matter: LegalDashboardMatterSummary): boolean {
    return matter.next_date === legalCourtTodayIso();
  }

  saveQuickCapture(payload: LogLegalHearingOutcomePayload): void {
    const matter = this.quickCaptureMatter();
    if (!matter) {
      return;
    }
    this.store.logHearingOutcome(matter.matter_id, payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        this.toast.success({
          title: 'Hearing note saved',
          message: result.obligation_candidates.length
            ? `${result.obligation_candidates.length} direction(s) ready for review.`
            : 'The matter timeline was updated.',
        });
        this.quickCaptureMatter.set(null);
        this.loadDashboardSummary();
      },
      error: () => {
        this.toast.error({ title: 'Could not save hearing note', message: 'Try again with the entered details.' });
      },
    });
  }

  importFromCnr(): void {
    void this.router.navigate(['/my/business/vertical/legal/matters'], { queryParams: { import: 'cnr' } });
  }

  formatDate(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return 'Date not shown';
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
    const today = legalCourtTodayIso();
    const dateIso = legalCourtDateIsoFromDate(parsed);
    if (dateIso === today) {
      return 'today';
    }
    return parsed.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  priorityBriefClass(_tone: DashboardPriority['tone']): string {
    return 'border-slate-200 bg-slate-50';
  }

  priorityAccentClass(_tone: DashboardPriority['tone']): string {
    return 'bg-slate-300';
  }

  readinessTextClass(_tone: ReadinessSignal['tone']): string {
    return 'text-slate-800';
  }

  attentionItemClass(_tone: LegalAttentionItem['tone']): string {
    return 'border-slate-200 bg-slate-50 hover:border-slate-300';
  }

  private dueDateLabel(item: LegalDashboardObligationSummary): string {
    return item.due_date ? `Due ${this.formatDate(item.due_date)}` : 'No due date';
  }
}
