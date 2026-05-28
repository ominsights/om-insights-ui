/**
 * Legal matter list page. It supports search, filters, imports, create flows,
 * entitlement-aware states, and navigation into matter detail.
 */
import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer } from 'rxjs';
import { EntitlementDenial } from '@core/models/subscription.model';
import { SubscriptionService } from '@core/services/subscription.service';
import { ToastService } from '@core/services/toast.service';
import {
  Bell,
  Check,
  CircleAlert,
  Download,
  LoaderCircle,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  Minus,
  Plus,
  Search,
  X,
} from 'lucide-angular';
import { LegalMatterFormComponent } from '../../components/legal-matter-form/legal-matter-form.component';
import { BusinessUpgradePromptComponent } from '@shared/components/feedback/upgrade-prompt/upgrade-prompt.component';
import {
  COURT_TYPE_OPTIONS,
  CLIENT_ROLE_OPTIONS,
  CreateLegalMatterPayload,
  LegalClientRole,
  LegalMatter,
  LegalMatterImportCandidate,
  LegalMatterImportRefreshStatus,
  LegalMatterImportPreview,
  LegalMatterListDateFilter,
  LegalMatterStatus,
  MATTER_STATUS_OPTIONS,
  MATTER_TYPE_OPTIONS,
  labelForOption,
  isLegalMatterImportPreview,
} from '../../models/legal-matter.model';
import { LegalMatterStore } from '../../stores/legal-matter.store';
import { buildLegalCourtDateDisplay } from '../../utils/court-date-display.util';
import { buildLegalImportPreviewOrderDisplay } from '../../utils/import-preview-display.util';

type DateTone = 'overdue' | 'today' | 'upcoming' | 'none';
type DateFilter = 'all' | LegalMatterListDateFilter;

interface MatterIntelligenceBadge {
  label: string;
  icon: 'check' | 'circle-alert';
  className: string;
}

const DATE_FILTER_OPTIONS: { value: DateFilter; label: string }[] = [
  { value: 'all', label: 'All dates' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'this_month', label: 'This month' },
  { value: 'next_month', label: 'Next month' },
];
const DATE_FILTER_VALUES = new Set<DateFilter>(DATE_FILTER_OPTIONS.map(option => option.value));

@Component({
  selector: 'app-legal-matter-list',
  standalone: true,
  imports: [FormsModule, RouterLink, NgClass, LucideAngularModule, LegalMatterFormComponent, BusinessUpgradePromptComponent],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({ Bell, Check, CircleAlert, Download, LoaderCircle, Minus, Plus, Search, X }),
    },
  ],
  templateUrl: './legal-matter-list.component.html',
  styleUrls: ['./legal-matter-list.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalMatterListComponent implements OnInit {
  private readonly store = inject(LegalMatterStore);
  private readonly toast = inject(ToastService);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly matters = this.store.matters;
  readonly total = this.store.total;
  readonly isLoading = this.store.isLoading;
  readonly isSaving = this.store.isSaving;
  readonly isImporting = this.store.isImporting;
  readonly importPreview = this.store.importPreview;
  readonly error = this.store.error;
  readonly subscriptionSnapshot = this.subscriptionService.snapshot;

  readonly searchQuery = signal('');
  readonly statusFilter = signal<LegalMatterStatus | ''>('');
  readonly dateFilter = signal<DateFilter>('all');
  readonly showCreateForm = signal(false);
  readonly showImportPanel = signal(false);
  readonly cnrInput = signal('');
  readonly importClientRole = signal<LegalClientRole>('petitioner');
  readonly importError = signal<string | null>(null);
  readonly importRefreshStatus = signal<LegalMatterImportRefreshStatus | null>(null);
  readonly upgradePrompt = signal<EntitlementDenial | null>(null);
  readonly statusOptions = MATTER_STATUS_OPTIONS;
  readonly clientRoleOptions = CLIENT_ROLE_OPTIONS;
  readonly dateFilterOptions = DATE_FILTER_OPTIONS;
  readonly importRefreshMaxPolls = 3;
  readonly importRefreshStartedAt = signal<number | null>(null);
  readonly importRefreshElapsedSeconds = signal(0);
  readonly importPollingPaused = signal(false);
  private readonly activeImportRefreshSnapshotId = signal<string | null>(null);
  private importPollToken = 0;

  readonly hasActiveFilters = computed(() => Boolean(
    this.searchQuery().trim() || this.statusFilter() || this.dateFilter() !== 'all'
  ));
  readonly activeMatterUsage = computed(() => this.subscriptionSnapshot()?.entitlements?.['active_matters'] ?? null);
  readonly importRefreshTimingHint = computed(() => {
    const refresh = this.importRefreshStatus();
    if (!refresh) {
      return null;
    }

    const maxWaitSeconds = refresh.max_wait_seconds || 30;
    const elapsedSeconds = this.importRefreshElapsedSeconds();
    const elapsedPrefix = elapsedSeconds > 0
      ? `Elapsed ${this.formatElapsedSeconds(elapsedSeconds)}. `
      : '';

    if (refresh.status === 'refreshing') {
      const nextStep = this.importPollingPaused()
        ? 'Automatic checks paused. Use Check now to continue this same refresh.'
        : `Usually takes 10-${maxWaitSeconds} seconds. You can review the court match while we check.`;
      return `${elapsedPrefix}${nextStep}`;
    }

    if (refresh.status === 'refresh_timeout' && refresh.refresh_snapshot_id) {
      return 'Use Check now to continue this same refresh.';
    }

    return null;
  });
  readonly importPreviewReadiness = computed(() => {
    const preview = this.importPreview();
    if (!preview) {
      return null;
    }
    return {
      found: this.foundImportItems(preview),
      missing: this.missingImportItems(preview),
      needsReview: this.needsReviewImportItems(preview),
    };
  });
  readonly duplicateImportMatter = computed(() => {
    const preview = this.importPreview();
    const cnrNumber = preview?.matter.cnr_number?.trim().toUpperCase();
    if (!cnrNumber) {
      return null;
    }
    return this.matters().find(matter => matter.cnr_number?.trim().toUpperCase() === cnrNumber) ?? null;
  });
  readonly prioritizedMatters = computed(() =>
    [...this.matters()].sort((first, second) => {
      const changeDelta = (second.unreviewed_change_signal_count ?? 0) - (first.unreviewed_change_signal_count ?? 0);
      if (changeDelta !== 0) {
        return changeDelta;
      }
      return (first.next_date ?? '9999-12-31').localeCompare(second.next_date ?? '9999-12-31');
    })
  );

  ngOnInit(): void {
    timer(0, 1000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const refreshStartedAt = this.importRefreshStartedAt();
      if (!refreshStartedAt || !this.importRefreshStatus()) {
        if (this.importRefreshElapsedSeconds() !== 0) {
          this.importRefreshElapsedSeconds.set(0);
        }
        return;
      }
      this.importRefreshElapsedSeconds.set(Math.max(0, Math.floor((Date.now() - refreshStartedAt) / 1000)));
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.searchQuery.set(params.get('q') ?? '');
      const requestedStatus = params.get('status') as LegalMatterStatus | null;
      const status = requestedStatus && MATTER_STATUS_OPTIONS.some(option => option.value === requestedStatus)
        ? requestedStatus
        : '';
      this.statusFilter.set(status);
      const requestedDateFilter = params.get('date') as DateFilter | null;
      this.dateFilter.set(requestedDateFilter && DATE_FILTER_VALUES.has(requestedDateFilter) ? requestedDateFilter : 'all');

      if (params.get('import') === 'cnr') {
        this.openImportPanel();
        const cnr = params.get('cnr');
        if (cnr) {
          this.cnrInput.set(cnr.trim().toUpperCase());
        }
      }

      this.loadMatters();
    });
    this.subscriptionService.loadPlans().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ error: () => undefined });
    this.subscriptionService.loadSnapshot().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ error: () => undefined });
  }

  loadMatters(): void {
    const status = this.statusFilter();
    const date = this.dateFilter();
    this.store.loadMatters({
      status: status || undefined,
      q: this.searchQuery().trim() || undefined,
      date: date === 'all' ? undefined : date,
      page: 1,
      page_size: 50,
    });
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('');
    this.dateFilter.set('all');
    this.applyFilters();
  }

  updateStatusFilter(status: LegalMatterStatus | ''): void {
    this.statusFilter.set(status);
    this.applyFilters();
  }

  updateDateFilter(filter: DateFilter): void {
    this.dateFilter.set(filter);
    this.applyFilters();
  }

  updateImportClientRole(role: LegalClientRole | string): void {
    this.importClientRole.set(role as LegalClientRole);
  }

  updateCnrInput(value: string): void {
    const nextValue = value.toUpperCase();
    this.cnrInput.set(nextValue);
    this.importError.set(null);

    const previewCnr = this.importPreview()?.matter.cnr_number?.trim().toUpperCase();
    const refreshCnr = this.importRefreshStatus()?.cnr_number?.trim().toUpperCase();
    if ((previewCnr && previewCnr !== nextValue.trim()) || (refreshCnr && refreshCnr !== nextValue.trim())) {
      this.cancelImportPolling();
      this.store.clearImportPreview();
    }
  }

  applyFilters(): void {
    const query = this.searchQuery().trim();
    const status = this.statusFilter();
    const date = this.dateFilter();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        q: query || null,
        status: status || null,
        date: date === 'all' ? null : date,
      },
      queryParamsHandling: 'merge',
    }).then(changed => {
      if (!changed) {
        this.loadMatters();
      }
    });
  }

  openCreateForm(): void {
    this.showCreateForm.set(true);
  }

  closeCreateForm(): void {
    this.showCreateForm.set(false);
  }

  openImportPanel(): void {
    this.showImportPanel.set(true);
    this.showCreateForm.set(false);
  }

  closeImportPanel(): void {
    this.showImportPanel.set(false);
    this.cnrInput.set('');
    this.importClientRole.set('petitioner');
    this.importError.set(null);
    this.cancelImportPolling();
    this.store.clearImportPreview();
  }

  clearImportPreview(): void {
    this.importClientRole.set('petitioner');
    this.importError.set(null);
    this.cancelImportPolling();
    this.store.clearImportPreview();
  }

  createMatter(payload: CreateLegalMatterPayload): void {
    this.store.createMatter(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: matter => {
        this.toast.success({ title: 'Matter created', message: 'The legal matter is ready.' });
        this.subscriptionService.refresh();
        this.showCreateForm.set(false);
        void this.router.navigate(['/my/business/vertical/legal/matters', matter.matter_id]);
      },
      error: error => {
        const denial = this.subscriptionService.extractEntitlementDenial(error);
        if (denial) {
          this.upgradePrompt.set(denial);
          this.toast.warning({ title: 'Plan limit reached', message: denial.message });
          return;
        }
        this.toast.error({ title: 'Could not create matter', message: 'Please check the matter details and try again.' });
      },
    });
  }

  upgradePromptTitle(denial: EntitlementDenial): string {
    switch (denial.action) {
      case 'create_legal_matter':
        return 'Add your next active matter';
      case 'generate_hearing_packet':
        return 'Prepare more hearing packets';
      case 'query':
        return 'Continue matter research';
      case 'upload_document':
        return 'Add more case documents';
      default:
        return 'Plan limit reached';
    }
  }

  upgradePromptCopy(denial: EntitlementDenial): string {
    switch (denial.action) {
      case 'create_legal_matter':
        return 'You have already made one matter active. Add the next case when your practice needs another hearing-ready file.';
      case 'generate_hearing_packet':
        return 'Your next listing packet should not wait until the night before court.';
      case 'query':
        return 'Your research rhythm is working. Upgrade to keep asking without waiting for the next reset.';
      case 'upload_document':
        return 'Your matter file is growing. Upgrade so the full record stays in one place.';
      default:
        return 'Your practice is using this workspace enough for the next plan to start paying for itself.';
    }
  }

  previewImport(): void {
    const cnrNumber = this.cnrInput().trim().toUpperCase();
    this.importError.set(null);
    this.importRefreshStatus.set(null);
    this.store.clearImportPreview();
    if (!cnrNumber) {
      this.toast.error({ title: 'CNR required', message: 'Enter a CNR number to import a matter.' });
      return;
    }
    if (!/^[A-Z0-9]{16}$/.test(cnrNumber)) {
      const message = 'Enter the 16-character CNR exactly as shown on the court record.';
      this.importError.set(message);
      this.toast.error({ title: 'Check CNR number', message });
      return;
    }
    this.cancelImportPolling();
    const activePollToken = this.importPollToken;

    this.store.previewImportFromCnr({ cnr_number: cnrNumber }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        if (!isLegalMatterImportPreview(result)) {
          this.handleImportRefreshStatus(result, activePollToken);
          return;
        }
        this.importRefreshStatus.set(null);
        this.cnrInput.set(result.matter.cnr_number ?? cnrNumber);
        this.importError.set(null);
        this.toast.success({
          title: 'Latest court record ready',
          message: 'Review the imported matter before saving.',
        });
      },
      error: (error) => {
        this.importRefreshStatus.set(null);
        const message = this.importFailureMessage(error);
        this.importError.set(message);
        this.toast.error({ title: 'Import failed', message });
      },
    });
  }

  checkImportNow(): void {
    const refreshSnapshotId = this.importRefreshStatus()?.refresh_snapshot_id;
    if (!refreshSnapshotId) {
      return;
    }
    this.importPollToken += 1;
    this.importPollingPaused.set(false);
    this.checkImportRefresh(refreshSnapshotId, 1, this.importPollToken);
  }

  confirmImport(): void {
    const preview = this.importPreview();
    if (!preview) {
      return;
    }
    const duplicate = this.duplicateImportMatter();
    if (duplicate) {
      const message = 'A matter with this CNR already exists. Open the existing matter instead of importing it again.';
      this.importError.set(message);
      this.toast.warning({ title: 'Already imported', message });
      return;
    }

    this.store.confirmImportFromCnr({
      snapshot_id: preview.snapshot_id,
      client_role: this.importClientRole(),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        this.toast.success({ title: 'Matter imported', message: 'The imported matter is ready for review.' });
        this.closeImportPanel();
        void this.router.navigate(['/my/business/vertical/legal/matters', result.matter_id]);
      },
      error: (error) => {
        const message = this.importFailureMessage(error);
        this.importError.set(message);
        this.toast.error({ title: 'Could not save import', message });
      },
    });
  }

  dateTone(dateValue: string | null | undefined): DateTone {
    if (!dateValue) {
      return 'none';
    }

    const today = new Date();
    const todayIso = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString().slice(0, 10);
    if (dateValue < todayIso) {
      return 'overdue';
    }
    if (dateValue === todayIso) {
      return 'today';
    }
    return 'upcoming';
  }

  dateChipClass(dateValue: string | null | undefined): string {
    const tone = this.dateTone(dateValue);
    if (tone === 'overdue') {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    if (tone === 'today') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (tone === 'upcoming') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    return 'bg-gray-50 text-gray-500 border-gray-200';
  }

  matterDateChipClass(matter: LegalMatter): string {
    const display = buildLegalCourtDateDisplay(matter);
    if (display.kind === 'past_listed' || display.kind === 'listed_today') {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    if (display.kind === 'listed_after_disposal' || display.kind === 'past_listed_after_disposal') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (display.kind === 'listed_while_stayed' || display.kind === 'past_listed_while_stayed') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (display.kind === 'case_status') {
      return matter.status === 'stayed'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-slate-50 text-slate-700 border-slate-200';
    }
    if (display.kind === 'last_heard' || display.kind === 'awaiting_listing') {
      return 'bg-gray-50 text-gray-600 border-gray-200';
    }
    return this.dateChipClass(display.date);
  }

  statusChipClass(status: LegalMatterStatus): string {
    if (status === 'active') {
      return 'bg-teal-200/80 text-teal-900 border-teal-400';
    }
    if (status === 'stayed') {
      return 'bg-amber-200/80 text-amber-950 border-amber-400';
    }
    if (status === 'disposed') {
      return 'bg-slate-200/80 text-slate-800 border-slate-400';
    }
    if (status === 'inactive_over_limit') {
      return 'bg-rose-200/80 text-rose-900 border-rose-400';
    }
    return 'bg-gray-200/80 text-gray-800 border-gray-400';
  }

  matterTypeLabel(matter: LegalMatter): string {
    return labelForOption(MATTER_TYPE_OPTIONS, matter.matter_type);
  }

  statusLabel(matter: LegalMatter): string {
    if (matter.status === 'inactive_over_limit') {
      return 'Locked by plan';
    }
    return labelForOption(MATTER_STATUS_OPTIONS, matter.status);
  }

  courtTypeLabel(matter: LegalMatter): string {
    return labelForOption(COURT_TYPE_OPTIONS, matter.court_type);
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

  relativeDateLabel(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return 'No date';
    }
    const today = new Date();
    const todayIso = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString().slice(0, 10);
    const target = new Date(`${dateValue}T00:00:00`).getTime();
    const todayMs = new Date(`${todayIso}T00:00:00`).getTime();
    if (Number.isNaN(target)) {
      return dateValue;
    }
    const days = Math.round((target - todayMs) / 86_400_000);
    if (days < -1) {
      return `${Math.abs(days)} days overdue`;
    }
    if (days === -1) {
      return 'Yesterday';
    }
    if (days === 0) {
      return 'TODAY';
    }
    if (days === 1) {
      return 'Tomorrow';
    }
    if (days <= 7) {
      return `In ${days} days`;
    }
    if (days <= 30) {
      return `In ${days} days`;
    }
    return this.formatDate(dateValue);
  }

  matterRelativeDateLabel(matter: LegalMatter): string {
    const display = buildLegalCourtDateDisplay(matter);
    if (!display.date) {
      return display.hasTerminalLifecycle || matter.status === 'disposed' ? 'No listed date' : 'No date';
    }
    if (
      display.kind === 'past_listed'
      || display.kind === 'past_listed_after_disposal'
      || display.kind === 'past_listed_while_stayed'
    ) {
      const daysAgo = Math.abs(display.listedDeltaDays ?? 0);
      return daysAgo > 0 ? `Listed ${daysAgo} day(s) ago` : this.formatDate(display.date);
    }
    if (display.dateField === 'last_hearing_date' || display.hasTerminalLifecycle || matter.status === 'disposed') {
      return this.formatDate(display.date);
    }
    return this.relativeDateLabel(display.date);
  }

  matterDateTitle(matter: LegalMatter): string {
    const display = buildLegalCourtDateDisplay(matter);
    if (!display.date) {
      return display.label;
    }
    return `${display.label}: ${this.formatDate(display.date)}`;
  }

  relativeDateColorClass(dateValue: string | null | undefined): string {
    if (!dateValue) return 'text-gray-500';
    const today = new Date();
    const todayIso = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString().slice(0, 10);
    const target = new Date(`${dateValue}T00:00:00`).getTime();
    const todayMs = new Date(`${todayIso}T00:00:00`).getTime();
    if (Number.isNaN(target)) return 'text-gray-500';
    const days = Math.round((target - todayMs) / 86_400_000);
    if (days < 0) return 'text-rose-700 font-bold';
    if (days === 0) return 'text-rose-700 font-bold';
    if (days === 1) return 'text-amber-700';
    if (days <= 7) return 'text-amber-700';
    if (days <= 30) return 'text-emerald-700';
    return 'text-gray-600';
  }

  matterDateTextClass(matter: LegalMatter): string {
    const display = buildLegalCourtDateDisplay(matter);
    if (display.kind === 'listed_after_disposal' || display.kind === 'past_listed_after_disposal') {
      return 'text-amber-800';
    }
    if (display.kind === 'listed_while_stayed' || display.kind === 'past_listed_while_stayed') {
      return 'text-amber-800';
    }
    if (display.kind === 'case_status') {
      return 'text-slate-700';
    }
    return this.relativeDateColorClass(display.date);
  }

  dateFilterClass(filter: DateFilter): string {
    return this.dateFilter() === filter
      ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
      : 'border-gray-200 bg-white text-gray-600 hover:border-emerald-300 hover:text-emerald-700';
  }

  emptyMatterTitle(): string {
    if (this.dateFilter() === 'today') {
      return 'No matters listed today';
    }
    if (this.dateFilter() === 'week') {
      return 'No matters listed this week';
    }
    if (this.dateFilter() === 'this_month') {
      return 'No matters listed this month';
    }
    if (this.dateFilter() === 'next_month') {
      return 'No matters listed next month';
    }
    return this.hasActiveFilters() ? 'No matching matters' : 'No matters found';
  }

  emptyMatterMessage(): string {
    if (this.dateFilter() === 'today') {
      return 'Today uses the matter listed date. Clear the date filter to see the full matter list.';
    }
    if (this.dateFilter() === 'week') {
      return 'This week uses matters with a listed date in the next seven days.';
    }
    if (this.dateFilter() === 'this_month') {
      return 'This month uses matters with a listed date from today through month end.';
    }
    if (this.dateFilter() === 'next_month') {
      return 'Next month uses matters with a listed date in the next calendar month.';
    }
    return this.hasActiveFilters()
      ? 'Adjust the search, status, or date filter to see more matters.'
      : 'Create a matter to start linking documents and dates.';
  }

  syncFreshnessLabel(matter: LegalMatter): string | null {
    if (!matter.last_synced_at) return null;
    const checkedAt = new Date(matter.last_synced_at).getTime();
    if (Number.isNaN(checkedAt)) return null;
    const ageDays = Math.max(0, Math.floor((Date.now() - checkedAt) / 86_400_000));
    if (ageDays <= 7) return null;
    return `Synced ${ageDays}d ago`;
  }

  importNaturalLanguageSummary(): string | null {
    const preview = this.importPreview();
    if (!preview) return null;
    const title = preview.matter.title || preview.matter.cnr_number || 'case';
    const court = preview.matter.court_name || 'court';
    const timelineCount = preview.timeline_events.length;
    const orderText = this.previewOrderSummary(preview);
    const courtDate = this.previewCourtDateLine(preview.matter) || 'No listed date reported';
    return `Found case "${title}" at "${court}". Imported ${timelineCount} hearing dates, ${orderText}. ${courtDate}.`;
  }

  matterDateLabel(matter: LegalMatter): string {
    return buildLegalCourtDateDisplay(matter).label;
  }

  previewCourtDateLine(matter: { status?: string | null; next_date?: string | null; last_hearing_date?: string | null }): string | null {
    const display = buildLegalCourtDateDisplay(matter);
    if (display.date) {
      return `${display.label} ${this.formatDate(display.date)}`;
    }
    return null;
  }

  importCandidateTitle(candidate: LegalMatterImportCandidate): string {
    return candidate.title || candidate.cnr_number || 'Court match';
  }

  importCandidateParties(candidate: LegalMatterImportCandidate): string {
    const petitioner = candidate.petitioners?.[0] || 'Petitioner not available';
    const respondent = candidate.respondents?.[0];
    return respondent ? `${petitioner} vs ${respondent}` : petitioner;
  }

  importCandidateCourtLine(candidate: LegalMatterImportCandidate): string {
    const parts = [
      candidate.court_name || candidate.court_code,
      candidate.case_type || candidate.case_number,
      candidate.status,
    ].filter(Boolean);
    return parts.length ? parts.join(' · ') : 'Court details are being checked';
  }

  importCandidateDateLine(candidate: LegalMatterImportCandidate): string | null {
    if (!candidate.next_hearing_date) {
      return null;
    }
    return `Candidate next date ${candidate.next_hearing_date}`;
  }

  previewOrderCount(preview: LegalMatterImportPreview): number {
    return buildLegalImportPreviewOrderDisplay(preview).count;
  }

  primaryCaseLabel(matter: LegalMatter): string {
    if (matter.cnr_number) {
      return `CNR ${matter.cnr_number}`;
    }
    return matter.case_number || matter.case_type || this.courtTypeLabel(matter);
  }

  secondaryCaseLabel(matter: LegalMatter): string | null {
    const primary = new Set([
      matter.cnr_number,
      matter.case_number,
      matter.case_type,
    ].filter(Boolean).map(value => String(value).trim().toLowerCase()));
    const parts: string[] = [];
    if (matter.filing_number && !primary.has(matter.filing_number.trim().toLowerCase())) {
      parts.push(`Filing ${matter.filing_number}`);
    }
    if (matter.registration_number && !primary.has(matter.registration_number.trim().toLowerCase())) {
      parts.push(`Reg ${matter.registration_number}`);
    }
    return parts.length ? parts.join(' · ') : null;
  }

  changeSignalLabel(matter: LegalMatter): string {
    const count = matter.unreviewed_change_signal_count ?? 0;
    if (count === 1) {
      return '1 new court update';
    }
    return `${count} new court updates`;
  }

  hasMatterIntelligenceAttention(matter: LegalMatter): boolean {
    return matter.summary_delta_status === 'has_delta' || (matter.pending_summary_delta_count ?? 0) > 0;
  }

  matterIntelligenceBadge(matter: LegalMatter): MatterIntelligenceBadge | null {
    const pendingCount = matter.pending_summary_delta_count ?? 0;
    if (this.hasMatterIntelligenceAttention(matter)) {
      return {
        icon: 'circle-alert',
        label: pendingCount > 0
          ? `${pendingCount} brief update${pendingCount === 1 ? '' : 's'}`
          : 'Refresh suggested',
        className: 'border-indigo-200 bg-indigo-50 text-indigo-800',
      };
    }
    if (matter.last_summary_enrichment_at && matter.summary_delta_status === 'clean') {
      return {
        icon: 'check',
        label: 'Brief current',
        className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      };
    }
    return null;
  }

  private foundImportItems(preview: LegalMatterImportPreview): string[] {
    const found: string[] = [];
    if (preview.matter.cnr_number) {
      found.push('CNR');
    }
    if (preview.matter.court_name) {
      found.push('court');
    }
    if (preview.matter.petitioners.length || preview.matter.respondents.length) {
      found.push('parties');
    }
    if (preview.matter.next_date) {
      found.push('listed date');
    }
    if (preview.timeline_events.length) {
      found.push(`${preview.timeline_events.length} timeline event${preview.timeline_events.length === 1 ? '' : 's'}`);
    }
    const orderDisplay = buildLegalImportPreviewOrderDisplay(preview);
    if (orderDisplay.foundLabel) {
      found.push(orderDisplay.foundLabel);
    }
    return found.length ? found : ['court response'];
  }

  private missingImportItems(preview: LegalMatterImportPreview): string[] {
    const missing: string[] = [];
    if (!preview.matter.court_name) {
      missing.push('court name');
    }
    if (!preview.matter.petitioners.length) {
      missing.push('petitioner');
    }
    if (!preview.matter.respondents.length) {
      missing.push('respondent');
    }
    if (!preview.matter.next_date) {
      missing.push('listed date');
    }
    if (buildLegalImportPreviewOrderDisplay(preview).missingDetails) {
      missing.push('orders');
    }
    return missing;
  }

  private previewOrderSummary(preview: LegalMatterImportPreview): string {
    return buildLegalImportPreviewOrderDisplay(preview).summary;
  }

  private needsReviewImportItems(preview: LegalMatterImportPreview): string[] {
    const needsReview = ['all imported fields'];
    if (preview.obligation_candidates.length) {
      needsReview.push(`${preview.obligation_candidates.length} order review${preview.obligation_candidates.length === 1 ? '' : 's'}`);
    }
    if (preview.warnings.length) {
      needsReview.push(`${preview.warnings.length} provider warning${preview.warnings.length === 1 ? '' : 's'}`);
    }
    return needsReview;
  }

  private checkImportRefresh(refreshSnapshotId: string, pollCount: number, pollToken: number): void {
    this.store.checkImportRefresh(refreshSnapshotId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        if (!isLegalMatterImportPreview(result)) {
          this.handleImportRefreshStatus(result, pollToken, pollCount);
          return;
        }
        this.importRefreshStatus.set(null);
        this.cnrInput.set(result.matter.cnr_number ?? this.cnrInput().trim().toUpperCase());
        this.importError.set(null);
        this.toast.success({
          title: 'Latest court record ready',
          message: 'Review the imported matter before saving.',
        });
      },
      error: error => {
        this.importRefreshStatus.set(null);
        const message = this.importFailureMessage(error);
        this.importError.set(message);
        this.toast.error({ title: 'Import failed', message });
      },
    });
  }

  private handleImportRefreshStatus(
    refreshStatus: LegalMatterImportRefreshStatus,
    pollToken: number,
    pollCount = 0
  ): void {
    this.store.clearImportPreview();
    this.importRefreshStatus.set(refreshStatus);
    this.importError.set(null);
    this.cnrInput.set(refreshStatus.cnr_number || this.cnrInput().trim().toUpperCase());
    this.trackImportRefreshStatus(refreshStatus);

    if (pollCount === 0 && refreshStatus.status === 'refreshing') {
      this.toast.info({
        title: refreshStatus.candidate ? 'Court match found' : 'Checking latest court record',
        message: refreshStatus.message || 'We will check again shortly.',
      });
    }

    if (refreshStatus.status !== 'refreshing') {
      this.importPollingPaused.set(false);
      const title = refreshStatus.status === 'provider_unavailable'
        ? 'Court data unavailable'
        : refreshStatus.status === 'not_found_after_refresh'
          ? 'Court record not found'
          : 'Court data still refreshing';
      this.toast.warning({ title, message: refreshStatus.message });
      return;
    }

    if (!refreshStatus.refresh_snapshot_id) {
      const message = 'We are still waiting for court data. Try again in a minute.';
      this.importError.set(message);
      this.toast.warning({ title: 'Court data still refreshing', message });
      return;
    }

    if (pollCount >= this.importRefreshMaxPolls) {
      this.importPollingPaused.set(true);
      this.toast.warning({
        title: 'Court data still refreshing',
        message: 'Automatic checks paused. Use Check now to continue this same refresh.',
      });
      return;
    }

    this.importPollingPaused.set(false);
    this.scheduleImportPoll(
      refreshStatus.refresh_snapshot_id,
      refreshStatus.retry_after_seconds || 10,
      pollCount + 1,
      pollToken
    );
  }

  private scheduleImportPoll(refreshSnapshotId: string, retryAfterSeconds: number, pollCount: number, pollToken: number): void {
    const delayMs = Math.min(Math.max(retryAfterSeconds, 1), 30) * 1000;
    timer(delayMs).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (pollToken !== this.importPollToken || !this.showImportPanel()) {
        return;
      }
      this.checkImportRefresh(refreshSnapshotId, pollCount, pollToken);
    });
  }

  private cancelImportPolling(): void {
    this.importPollToken += 1;
    this.importRefreshStatus.set(null);
    this.importRefreshStartedAt.set(null);
    this.importRefreshElapsedSeconds.set(0);
    this.importPollingPaused.set(false);
    this.activeImportRefreshSnapshotId.set(null);
  }

  private trackImportRefreshStatus(refreshStatus: LegalMatterImportRefreshStatus): void {
    const refreshSnapshotId = refreshStatus.refresh_snapshot_id ?? null;
    if (!refreshSnapshotId) {
      this.importRefreshStartedAt.set(null);
      this.importRefreshElapsedSeconds.set(0);
      this.activeImportRefreshSnapshotId.set(null);
      return;
    }
    if (this.activeImportRefreshSnapshotId() !== refreshSnapshotId) {
      this.activeImportRefreshSnapshotId.set(refreshSnapshotId);
      this.importRefreshStartedAt.set(Date.now());
      this.importRefreshElapsedSeconds.set(0);
      this.importPollingPaused.set(false);
    }
  }

  private formatElapsedSeconds(seconds: number): string {
    if (seconds < 60) {
      return `${seconds}s`;
    }
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return remainingSeconds ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
  }

  private importFailureMessage(error: unknown): string {
    const code = this.errorCode(error);
    if (code === 'LEGAL_PROVIDER_NOT_FOUND') {
      return 'No court record found for this CNR. Check the number and try again.';
    }
    if (code === 'LEGAL_PROVIDER_TIMEOUT') {
      return 'Could not reach court data. Try again.';
    }
    if (code === 'LEGAL_PROVIDER_RATE_LIMITED') {
      return 'Court data is busy right now. Please retry in a minute.';
    }
    if (code === 'LEGAL_PROVIDER_NOT_CONFIGURED') {
      return 'Court data provider is not available right now. Try again.';
    }
    if (code === 'LEGAL_IMPORT_DUPLICATE_MATTER') {
      return 'A matter with this CNR already exists. Open the existing matter instead of importing it again.';
    }
    if (code === 'VALIDATION_ERROR') {
      return 'Check the import details and try again.';
    }
    return this.errorMessage(error, 'The court record could not be imported. Try again.');
  }

  private errorCode(error: unknown): string | null {
    return this.errorValue(error, 'code');
  }

  private errorMessage(error: unknown, fallback: string): string {
    return this.errorValue(error, 'message') || fallback;
  }

  private errorValue(error: unknown, key: 'code' | 'message'): string | null {
    const response = error as {
      error?: {
        [field: string]: unknown;
        error?: { [field: string]: unknown };
      };
      [field: string]: unknown;
    };
    const nested = response.error?.error?.[key];
    if (typeof nested === 'string' && nested.trim()) {
      return nested;
    }
    const top = response.error?.[key];
    if (typeof top === 'string' && top.trim()) {
      return top;
    }
    const detail = response.error?.['detail'];
    if (detail && typeof detail === 'object') {
      const detailValue = (detail as Record<string, unknown>)[key];
      if (typeof detailValue === 'string' && detailValue.trim()) {
        return detailValue;
      }
    }
    const direct = response[key];
    if (typeof direct === 'string' && direct.trim()) {
      return direct;
    }
    return null;
  }
}
