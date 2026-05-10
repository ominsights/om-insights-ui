import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize, map } from 'rxjs/operators';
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
import { LegalMatter, LegalObligation, MATTER_STATUS_OPTIONS, labelForOption } from '../../models/legal-matter.model';
import { LegalMatterApiService } from '../../services/legal-matter-api.service';
import { LegalMatterStore } from '../../stores/legal-matter.store';

interface ObligationHealth {
  pendingReview: number;
  verified: number;
  dismissed: number;
  overdue: number;
  total: number;
}

interface MatterObligation {
  matter: LegalMatter;
  obligation: LegalObligation;
}

interface DashboardPriority {
  label: string;
  title: string;
  detail: string;
  meta?: string;
  actionLabel?: string;
  matter?: LegalMatter;
  tone: 'rose' | 'amber' | 'blue' | 'emerald';
}

interface ReadinessSignal {
  label: string;
  value: string | number;
  helper: string;
  icon: string;
  tone: 'rose' | 'amber' | 'blue' | 'emerald' | 'slate';
  route: string;
}

interface LegalAttentionItem {
  id: string;
  label: string;
  title: string;
  detail: string;
  meta: string;
  icon: string;
  matter: LegalMatter;
  tone: 'rose' | 'amber' | 'blue';
  sort: number;
}

type ObligationLoadResult =
  | { ok: true; matter: LegalMatter; obligations: LegalObligation[] }
  | { ok: false; matter: LegalMatter; obligations: [] };

const EMPTY_OBLIGATION_HEALTH: ObligationHealth = {
  pendingReview: 0,
  verified: 0,
  dismissed: 0,
  overdue: 0,
  total: 0,
};

function todayIso(): string {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString().slice(0, 10);
}

function addDaysIso(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).toISOString().slice(0, 10);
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
  private readonly store = inject(LegalMatterStore);
  private readonly api = inject(LegalMatterApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly matters = this.store.matters;
  readonly isLoading = this.store.isLoading;
  readonly error = this.store.error;
  readonly cnrInput = signal('');
  readonly obligationHealth = signal<ObligationHealth>(EMPTY_OBLIGATION_HEALTH);
  readonly matterObligations = signal<MatterObligation[]>([]);
  readonly isObligationHealthLoading = signal(false);
  readonly obligationHealthError = signal('');

  private obligationHealthKey = '';

  readonly hasMatters = computed(() => this.matters().length > 0);
  readonly activeMatterCount = computed(() => this.matters().filter(matter => matter.status === 'active').length);
  readonly hearingsThisWeekCount = computed(() => this.hearingsThisWeek().length);
  readonly pendingChangeSignalCount = computed(() =>
    this.matters().reduce((count, matter) => count + (matter.unreviewed_change_signal_count ?? 0), 0)
  );
  readonly overdueMatterCount = computed(() => this.overdueMatters().length);
  readonly upcomingHearings = computed(() => this.upcomingMatterDates().slice(0, 5));
  readonly reviewItemCount = computed(() => this.obligationHealth().pendingReview + this.pendingChangeSignalCount());
  readonly pendingCourtUpdates = computed(() =>
    this.matters()
      .filter(matter => (matter.unreviewed_change_signal_count ?? 0) > 0)
      .sort((first, second) => (second.unreviewed_change_signal_count ?? 0) - (first.unreviewed_change_signal_count ?? 0))
      .slice(0, 5)
  );
  readonly reviewQueue = computed(() =>
    this.matterObligations()
      .filter(item => this.isPendingObligation(item.obligation))
      .sort((first, second) => {
        const priorityDelta = this.priorityRank(second.obligation.priority) - this.priorityRank(first.obligation.priority);
        if (priorityDelta !== 0) {
          return priorityDelta;
        }
        return (first.obligation.due_date || '9999-12-31').localeCompare(second.obligation.due_date || '9999-12-31');
      })
      .slice(0, 5)
  );
  readonly linkedDocumentCount = computed(() =>
    this.matters().reduce((count, matter) => count + (matter.linked_document_ids?.length ?? 0), 0)
  );
  readonly readinessSignals = computed<ReadinessSignal[]>(() => [
    {
      label: 'Overdue',
      value: this.overdueMatterCount(),
      helper: this.overdueMatterCount() > 0 ? 'Needs action' : 'Clear',
      icon: 'circle-alert',
      tone: this.overdueMatterCount() > 0 ? 'rose' : 'slate',
      route: '/my/business/vertical/legal/matters',
    },
    {
      label: 'This week',
      value: this.hearingsThisWeekCount(),
      helper: 'Listed dates',
      icon: 'calendar-days',
      tone: this.hearingsThisWeekCount() > 0 ? 'amber' : 'slate',
      route: '/my/business/vertical/legal/matters',
    },
    {
      label: 'Review queue',
      value: this.reviewItemCount(),
      helper: 'Updates + obligations',
      icon: 'list-checks',
      tone: this.reviewItemCount() > 0 ? 'rose' : 'emerald',
      route: '/my/business/vertical/legal/matters',
    },
    {
      label: 'Case Files',
      value: this.linkedDocumentCount(),
      helper: this.linkedDocumentCount() > 0 ? 'Linked docs' : 'Add documents',
      icon: 'file-text',
      tone: this.linkedDocumentCount() > 0 ? 'blue' : 'slate',
      route: '/my/business/documents',
    },
  ]);
  readonly attentionQueue = computed<LegalAttentionItem[]>(() => {
    const today = todayIso();
    const obligationItems = this.reviewQueue().map(item => {
      const isOverdue = Boolean(item.obligation.due_date) && item.obligation.due_date! < today;
      return {
        id: item.obligation.action_id || `${item.matter.matter_id}:${item.obligation.description}`,
        label: isOverdue ? 'Overdue obligation' : 'Obligation review',
        title: item.matter.title,
        detail: item.obligation.description,
        meta: item.obligation.due_date ? `Due ${this.formatDate(item.obligation.due_date)}` : 'No due date',
        icon: 'list-checks',
        matter: item.matter,
        tone: (isOverdue ? 'rose' : 'amber') as LegalAttentionItem['tone'],
        sort: isOverdue ? 0 : 10,
      };
    });

    const changeItems = this.pendingCourtUpdates().map(matter => ({
      id: `${matter.matter_id}:change-signal`,
      label: 'Court update',
      title: matter.title,
      detail: `${matter.unreviewed_change_signal_count} new change signal${matter.unreviewed_change_signal_count === 1 ? '' : 's'} pending review.`,
      meta: matter.next_date ? `Next date ${this.formatDate(matter.next_date)}` : this.statusLabel(matter),
      icon: 'bell',
      matter,
      tone: 'amber' as LegalAttentionItem['tone'],
      sort: 20,
    }));

    return [...obligationItems, ...changeItems]
      .sort((first, second) => first.sort - second.sort)
      .slice(0, 5);
  });
  readonly nextPriority = computed<DashboardPriority>(() => {
    const topAttentionItem = this.attentionQueue()[0];
    if (topAttentionItem) {
      return {
        label: topAttentionItem.label,
        title: topAttentionItem.title,
        detail: topAttentionItem.detail,
        meta: topAttentionItem.meta,
        actionLabel: 'Open matter',
        matter: topAttentionItem.matter,
        tone: topAttentionItem.tone,
      };
    }

    const nextHearing = this.upcomingHearings()[0];
    if (nextHearing) {
      return {
        label: 'Next listed matter',
        title: nextHearing.title,
        detail: `${this.formatDate(nextHearing.next_date)} at ${nextHearing.court_name}`,
        meta: this.statusLabel(nextHearing),
        actionLabel: 'Prepare file',
        matter: nextHearing,
        tone: 'blue',
      };
    }

    return {
      label: 'Workspace steady',
      title: 'No urgent legal work queued',
      detail: 'Imported matters, obligations, and court changes will update this brief automatically.',
      meta: `${this.activeMatterCount()} active matters`,
      actionLabel: 'View matters',
      tone: 'emerald',
    };
  });
  readonly priorityMatterSyncWarning = computed<string | null>(() => {
    const priority = this.nextPriority();
    const matter = priority.matter;
    if (!matter?.last_synced_at) return null;
    const checkedAt = new Date(matter.last_synced_at).getTime();
    if (Number.isNaN(checkedAt)) return null;
    const ageDays = Math.max(0, Math.floor((Date.now() - checkedAt) / 86_400_000));
    if (ageDays <= 7) return null;
    return `⚠ Court data last checked ${ageDays} days ago. Sync before relying on this.`;
  });

  constructor() {
    effect(() => {
      const matters = this.matters();
      const key = matters.map(matter => matter.matter_id).join('|');
      if (key === this.obligationHealthKey) {
        return;
      }
      this.obligationHealthKey = key;
      this.loadObligationHealth(matters);
    }, { allowSignalWrites: true });
  }

  ngOnInit(): void {
    this.loadMatters();
  }

  loadMatters(): void {
    this.store.loadMatters({ page: 1, page_size: 50 });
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

  attentionItemUrgency(item: LegalAttentionItem): string {
    if (!item.matter?.next_date) return '';
    const today = todayIso();
    const nextDate = item.matter.next_date;
    if (nextDate < today) {
      const days = Math.round((new Date(`${today}T00:00:00`).getTime() - new Date(`${nextDate}T00:00:00`).getTime()) / 86_400_000);
      return `${days} days overdue`;
    }
    if (nextDate === today) return 'Due TODAY';
    const tomorrow = addDaysIso(1);
    if (nextDate === tomorrow) return 'Due TOMORROW';
    return '';
  }

  statusLabel(matter: LegalMatter): string {
    return labelForOption(MATTER_STATUS_OPTIONS, matter.status) || matter.status;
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

  private hearingsThisWeek(): LegalMatter[] {
    const today = todayIso();
    const sevenDaysOut = addDaysIso(7);
    return this.matters().filter(matter =>
      Boolean(matter.next_date) &&
      matter.next_date! >= today &&
      matter.next_date! <= sevenDaysOut &&
      matter.status !== 'disposed'
    );
  }

  private overdueMatters(): LegalMatter[] {
    const today = todayIso();
    return this.matters().filter(matter =>
      Boolean(matter.next_date) &&
      matter.next_date! < today &&
      matter.status !== 'disposed'
    );
  }

  private upcomingMatterDates(): LegalMatter[] {
    const today = todayIso();
    return this.matters()
      .filter(matter => Boolean(matter.next_date) && matter.next_date! >= today)
      .sort((first, second) => first.next_date!.localeCompare(second.next_date!));
  }

  private loadObligationHealth(matters: LegalMatter[]): void {
    if (!matters.length) {
      this.matterObligations.set([]);
      this.obligationHealth.set(EMPTY_OBLIGATION_HEALTH);
      this.obligationHealthError.set('');
      this.isObligationHealthLoading.set(false);
      return;
    }

    this.isObligationHealthLoading.set(true);
    this.obligationHealthError.set('');

    forkJoin(
      matters.map(matter =>
        this.api.listObligations(matter.matter_id).pipe(
          map(obligations => ({ ok: true, matter, obligations }) as ObligationLoadResult),
          catchError(() => of({ ok: false, matter, obligations: [] } as ObligationLoadResult))
        )
      )
    ).pipe(
      map(results => ({
        obligations: results.flatMap(result =>
          result.obligations.map(obligation => ({ matter: result.matter, obligation }))
        ),
        hasFailure: results.some(result => !result.ok),
      })),
      finalize(() => this.isObligationHealthLoading.set(false)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: result => {
        this.matterObligations.set(result.obligations);
        this.obligationHealth.set(this.calculateObligationHealth(result.obligations.map(item => item.obligation)));
        this.obligationHealthError.set(result.hasFailure ? 'Some obligation data could not load.' : '');
      },
      error: () => {
        this.matterObligations.set([]);
        this.obligationHealth.set(EMPTY_OBLIGATION_HEALTH);
        this.obligationHealthError.set('Could not load obligation health.');
      },
    });
  }

  private calculateObligationHealth(obligations: LegalObligation[]): ObligationHealth {
    const today = todayIso();
    const health = { ...EMPTY_OBLIGATION_HEALTH, total: obligations.length };

    for (const obligation of obligations) {
      const isDismissed = this.isDismissedObligation(obligation);
      const isVerified = this.isVerifiedObligation(obligation);
      const isPending = this.isPendingObligation(obligation);

      if (isDismissed) {
        health.dismissed += 1;
      } else if (isVerified) {
        health.verified += 1;
      } else if (isPending) {
        health.pendingReview += 1;
        if (obligation.due_date && obligation.due_date < today) {
          health.overdue += 1;
        }
      }
    }

    return health;
  }

  private isPendingObligation(obligation: LegalObligation): boolean {
    const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
    return ['', 'needs_review', 'unreviewed'].includes(reviewStatus);
  }

  private isDismissedObligation(obligation: LegalObligation): boolean {
    const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
    return ['dismissed', 'rejected', 'ignored'].includes(reviewStatus);
  }

  private isVerifiedObligation(obligation: LegalObligation): boolean {
    const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
    return ['accepted', 'approved', 'verified', 'reviewed', 'edited'].includes(reviewStatus);
  }

  private priorityRank(priority: string | null | undefined): number {
    const value = (priority || '').toLowerCase();
    if (value === 'high') {
      return 3;
    }
    if (value === 'medium') {
      return 2;
    }
    return 1;
  }
}
