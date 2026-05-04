import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize, map } from 'rxjs/operators';
import {
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CircleAlert,
  Download,
  Gavel,
  ListChecks,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  Scale,
  Search,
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

type StatTone = 'blue' | 'emerald' | 'amber' | 'rose' | 'slate';
type ObligationLoadResult = { ok: true; obligations: LegalObligation[] } | { ok: false; obligations: [] };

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
        Bell,
        BriefcaseBusiness,
        CalendarDays,
        Check,
        CircleAlert,
        Download,
        Gavel,
        ListChecks,
        Scale,
        Search,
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
  readonly total = this.store.total;
  readonly isLoading = this.store.isLoading;
  readonly error = this.store.error;
  readonly cnrInput = signal('');
  readonly obligationHealth = signal<ObligationHealth>(EMPTY_OBLIGATION_HEALTH);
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
  readonly pendingCourtUpdates = computed(() =>
    this.matters()
      .filter(matter => (matter.unreviewed_change_signal_count ?? 0) > 0)
      .sort((first, second) => (second.unreviewed_change_signal_count ?? 0) - (first.unreviewed_change_signal_count ?? 0))
      .slice(0, 5)
  );

  readonly stats = computed(() => [
    {
      label: 'Active Matters',
      value: this.activeMatterCount(),
      helper: `${this.total()} total tracked`,
      icon: 'briefcase-business',
      tone: 'blue' as StatTone,
      queryParams: { status: 'active' },
    },
    {
      label: 'Hearings This Week',
      value: this.hearingsThisWeekCount(),
      helper: 'Next 7 calendar days',
      icon: 'calendar-days',
      tone: 'amber' as StatTone,
      queryParams: {},
    },
    {
      label: 'Change Signals Pending',
      value: this.pendingChangeSignalCount(),
      helper: 'Court updates to review',
      icon: 'bell',
      tone: (this.pendingChangeSignalCount() > 0 ? 'rose' : 'emerald') as StatTone,
      queryParams: {},
    },
    {
      label: 'Overdue Matters',
      value: this.overdueMatterCount(),
      helper: 'Past listed dates',
      icon: 'circle-alert',
      tone: (this.overdueMatterCount() > 0 ? 'rose' : 'slate') as StatTone,
      queryParams: {},
    },
  ]);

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
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateValue;
    }
  }

  statusLabel(matter: LegalMatter): string {
    return labelForOption(MATTER_STATUS_OPTIONS, matter.status) || matter.status;
  }

  statCardClass(tone: StatTone): string {
    if (tone === 'amber') {
      return 'border-amber-200 bg-amber-50 text-amber-900';
    }
    if (tone === 'blue') {
      return 'border-blue-200 bg-blue-50 text-blue-900';
    }
    if (tone === 'rose') {
      return 'border-rose-200 bg-rose-50 text-rose-900';
    }
    if (tone === 'slate') {
      return 'border-slate-200 bg-slate-50 text-slate-900';
    }
    return 'border-emerald-200 bg-emerald-50 text-emerald-900';
  }

  private hearingsThisWeek(): LegalMatter[] {
    const today = todayIso();
    const sevenDaysOut = addDaysIso(7);
    return this.matters().filter(matter =>
      Boolean(matter.next_date) &&
      matter.next_date! >= today &&
      matter.next_date! <= sevenDaysOut &&
      matter.status !== 'disposed' &&
      matter.status !== 'archived'
    );
  }

  private overdueMatters(): LegalMatter[] {
    const today = todayIso();
    return this.matters().filter(matter =>
      Boolean(matter.next_date) &&
      matter.next_date! < today &&
      matter.status !== 'disposed' &&
      matter.status !== 'archived'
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
          map(obligations => ({ ok: true, obligations }) as ObligationLoadResult),
          catchError(() => of({ ok: false, obligations: [] } as ObligationLoadResult))
        )
      )
    ).pipe(
      map(results => ({
        obligations: results.flatMap(result => result.obligations),
        hasFailure: results.some(result => !result.ok),
      })),
      finalize(() => this.isObligationHealthLoading.set(false)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: result => {
        this.obligationHealth.set(this.calculateObligationHealth(result.obligations));
        this.obligationHealthError.set(result.hasFailure ? 'Some obligation data could not load.' : '');
      },
      error: () => {
        this.obligationHealth.set(EMPTY_OBLIGATION_HEALTH);
        this.obligationHealthError.set('Could not load obligation health.');
      },
    });
  }

  private calculateObligationHealth(obligations: LegalObligation[]): ObligationHealth {
    const today = todayIso();
    const health = { ...EMPTY_OBLIGATION_HEALTH, total: obligations.length };

    for (const obligation of obligations) {
      const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
      const isDismissed = ['dismissed', 'rejected', 'ignored'].includes(reviewStatus);
      const isVerified = ['accepted', 'approved', 'verified', 'reviewed'].includes(reviewStatus);

      if (isDismissed) {
        health.dismissed += 1;
      } else if (isVerified) {
        health.verified += 1;
      } else {
        health.pendingReview += 1;
        if (obligation.due_date && obligation.due_date < today) {
          health.overdue += 1;
        }
      }
    }

    return health;
  }
}
