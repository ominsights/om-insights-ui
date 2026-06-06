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
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-angular';
import { LegalMatterFormComponent } from '../../components/legal-matter-form/legal-matter-form.component';
import { ImportRepresentationSelectorComponent } from '../../components/import-representation-selector/import-representation-selector.component';
import { BusinessUpgradePromptComponent } from '@shared/components/feedback/upgrade-prompt/upgrade-prompt.component';
import {
  COURT_TYPE_OPTIONS,
  CreateLegalMatterPayload,
  LegalMatter,
  LegalMatterImportCandidate,
  LegalMatterImportRefreshStatus,
  LegalMatterImportPreview,
  LegalMatterListDateFilter,
  LegalProviderWarning,
  LegalMatterRepresentationSelectionPayload,
  LegalMatterStatus,
  MATTER_STATUS_OPTIONS,
  MATTER_TYPE_OPTIONS,
  labelForOption,
  isLegalMatterImportPreview,
} from '../../models/legal-matter.model';
import { LegalMatterStore } from '../../stores/legal-matter.store';
import { buildLegalCourtDateDisplay, courtDateDeltaDays } from '../../utils/court-date-display.util';
import { buildLegalImportPreviewOrderDisplay } from '../../utils/import-preview-display.util';
import { legalDateToneClass, legalDateTextClass, legalListedDateLabel } from '../../presentation';

type DateTone = 'past' | 'today' | 'future' | 'none';
type DateFilter = 'all' | LegalMatterListDateFilter;

interface MatterIntelligenceBadge {
  label: string;
  icon: 'check' | 'circle-alert' | 'clock' | 'refresh-cw';
  className: string;
}

interface ImportWarningNotice {
  code: string;
  message: string;
}

const DATE_FILTER_OPTIONS: { value: DateFilter; label: string }[] = [
  { value: 'all', label: 'All dates' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'this_month', label: 'This month' },
  { value: 'next_month', label: 'Next month' },
];
const DATE_FILTER_VALUES = new Set<DateFilter>(DATE_FILTER_OPTIONS.map(option => option.value));
// eCourts CNRs are 16 characters. Provider examples and our corpus show a
// 6-character court establishment code, then a 6-digit case number and year.
const LEGAL_CNR_PATTERN = /^[A-Z]{4}[A-Z0-9]{2}\d{10}$/;
const LEGAL_CNR_VALIDATION_MESSAGE = 'Enter a valid 16-character CNR: four letters, two court-code characters, then ten digits.';

function normalizeCnrInput(value: string | null | undefined): string {
  return String(value ?? '').toUpperCase().replace(/\s+/g, '');
}

@Component({
  selector: 'app-legal-matter-list',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    NgClass,
    LucideAngularModule,
    LegalMatterFormComponent,
    BusinessUpgradePromptComponent,
    ImportRepresentationSelectorComponent,
  ],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({ Bell, Check, CircleAlert, Download, LoaderCircle, Plus, RefreshCw, Search, X }),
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
  readonly importRepresentationSelection = signal<LegalMatterRepresentationSelectionPayload | null>(null);
  readonly importError = signal<string | null>(null);
  readonly importRefreshStatus = signal<LegalMatterImportRefreshStatus | null>(null);
  readonly upgradePrompt = signal<EntitlementDenial | null>(null);
  readonly statusOptions = MATTER_STATUS_OPTIONS;
  readonly dateFilterOptions = DATE_FILTER_OPTIONS;
  readonly importRefreshMaxPolls = 60;
  readonly importRefreshStartedAt = signal<number | null>(null);
  readonly importRefreshElapsedSeconds = signal(0);
  readonly importPollingPaused = signal(false);
  private readonly activeImportRefreshSnapshotId = signal<string | null>(null);
  private importPollToken = 0;
  private importRefreshRestored = false;

  readonly hasActiveFilters = computed(() => Boolean(
    this.searchQuery().trim() || this.statusFilter() || this.dateFilter() !== 'all'
  ));
  readonly activeMatterUsage = computed(() => this.subscriptionSnapshot()?.entitlements?.['active_matters'] ?? null);
  readonly importRefreshTimingHint = computed(() => {
    const refresh = this.importRefreshStatus();
    if (!refresh) {
      return null;
    }

    const maxWaitSeconds = refresh.max_wait_seconds || 300;
    const elapsedSeconds = this.importRefreshElapsedSeconds();
    const elapsedPrefix = elapsedSeconds > 0
      ? `Elapsed ${this.formatElapsedSeconds(elapsedSeconds)}. `
      : '';

    if (this.isImportRefreshPendingStatus(refresh.status)) {
      const nextStep = this.importPollingPaused()
        ? 'Automatic checks paused. Use Check now to continue this same refresh.'
        : `This can take up to ${this.formatElapsedSeconds(maxWaitSeconds)}. You can review the court match while we check.`;
      return `${elapsedPrefix}${nextStep}`;
    }

    if (refresh.status === 'refresh_timeout' && refresh.refresh_snapshot_id) {
      return 'Use Check now to continue this same refresh.';
    }

    return null;
  });
  readonly duplicateImportMatter = computed(() => {
    const preview = this.importPreview();
    const cnrNumber = preview?.court_record_facts.cnr_number?.trim().toUpperCase();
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
        const cnr = params.get('cnr');
        if (cnr) {
          this.cnrInput.set(normalizeCnrInput(cnr));
        }
        this.openImportPanel();
      }
      if (!this.importRefreshRestored) {
        this.restorePendingImportRefresh();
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

  updateImportRepresentationSelection(selection: LegalMatterRepresentationSelectionPayload | null): void {
    this.importRepresentationSelection.set(selection);
    this.importError.set(null);
    const activeRefresh = this.importRefreshStatus();
    if (activeRefresh?.refresh_snapshot_id) {
      this.store.savePendingImportRefreshState(activeRefresh, selection);
    }
  }

  updateCnrInput(value: string): void {
    const nextValue = normalizeCnrInput(value);
    this.cnrInput.set(nextValue);
    this.importError.set(null);

    const previewCnr = this.importPreview()?.court_record_facts.cnr_number?.trim().toUpperCase();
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
    if (!this.importRefreshStatus() && !this.importPreview() && !this.cnrInput().trim()) {
      this.restorePendingImportRefresh();
    }
  }

  closeImportPanel(): void {
    const activeRefresh = this.importRefreshStatus();
    if (activeRefresh?.refresh_snapshot_id) {
      this.store.savePendingImportRefreshState(activeRefresh, this.importRepresentationSelection());
    }
    this.showImportPanel.set(false);
    this.cnrInput.set('');
    this.importRepresentationSelection.set(null);
    this.importError.set(null);
    this.cancelImportPolling();
    if (!activeRefresh) {
      this.store.clearImportPreview();
    }
  }

  clearImportPreview(): void {
    this.importRepresentationSelection.set(null);
    this.importError.set(null);
    this.cancelImportPolling();
    this.store.clearImportPreview();
  }

  createMatter(payload: CreateLegalMatterPayload): void {
    this.store.createMatter(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: matter => {
        this.toast.success({ title: 'Matter created', message: 'The legal matter was saved.' });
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
        return 'Prepare more hearing notes';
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
        return 'You have already made one matter active. Add the next case when your practice needs another active file.';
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
    const cnrNumber = normalizeCnrInput(this.cnrInput());
    this.importError.set(null);
    this.importRefreshStatus.set(null);
    this.importRepresentationSelection.set(null);
    this.store.clearImportPreview();
    if (!cnrNumber) {
      this.toast.error({ title: 'CNR required', message: 'Enter a CNR number to import a matter.' });
      return;
    }
    if (!LEGAL_CNR_PATTERN.test(cnrNumber)) {
      const message = LEGAL_CNR_VALIDATION_MESSAGE;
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
        this.cnrInput.set(result.court_record_facts.cnr_number ?? cnrNumber);
        this.importRepresentationSelection.set(this.defaultRepresentationSelection(result));
        this.importError.set(null);
        this.toast.success({
          title: 'Latest court record found',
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

  private defaultRepresentationSelection(preview: LegalMatterImportPreview): LegalMatterRepresentationSelectionPayload | null {
    const petitioners = preview.party_selection_options?.petitioners ?? [];
    const respondents = preview.party_selection_options?.respondents ?? [];
    if (petitioners.length === 1 && respondents.length === 0) {
      return {
        represented_side: 'petitioner',
        selected_party_refs: [petitioners[0].party_ref],
        selection_mode: 'single',
      };
    }
    if (respondents.length === 1 && petitioners.length === 0) {
      return {
        represented_side: 'respondent',
        selected_party_refs: [respondents[0].party_ref],
        selection_mode: 'single',
      };
    }
    return null;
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
    const representation = this.importRepresentationSelection();
    if (!representation) {
      const message = 'Select the court-listed party or parties you represent before saving.';
      this.importError.set(message);
      this.toast.warning({ title: 'Representation required', message });
      return;
    }

    this.store.confirmImportFromCnr({
      snapshot_id: preview.snapshot_id,
      representation,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        this.toast.success(
          result.created_new_matter
            ? { title: 'Matter imported', message: 'The imported matter was saved for review.' }
            : {
              title: 'Already imported',
              message: 'This CNR is already in your matters. Opening the existing matter.',
            }
        );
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
    const days = courtDateDeltaDays(dateValue);
    if (days === null) {
      return 'none';
    }
    if (days < 0) {
      return 'past';
    }
    if (days === 0) {
      return 'today';
    }
    return 'future';
  }

  dateChipClass(dateValue: string | null | undefined): string {
    const tone = this.dateTone(dateValue);
    if (tone === 'past' || tone === 'today') return legalDateToneClass('attention');
    if (tone === 'future') return legalDateToneClass('neutral');
    return legalDateToneClass('neutral');
  }

  matterDateChipClass(matter: LegalMatter): string {
    const display = buildLegalCourtDateDisplay(matter);
    if (display.kind === 'past_listed' || display.kind === 'listed_today') return legalDateToneClass('attention');
    if (display.kind === 'listed_after_disposal' || display.kind === 'past_listed_after_disposal') {
      return legalDateToneClass('attention');
    }
    if (display.kind === 'listed_while_stayed' || display.kind === 'past_listed_while_stayed') {
      return legalDateToneClass('attention');
    }
    if (display.kind === 'case_status') {
      return matter.status === 'stayed'
        ? legalDateToneClass('attention')
        : legalDateToneClass('neutral');
    }
    if (display.kind === 'last_heard' || display.kind === 'awaiting_listing') {
      return legalDateToneClass('neutral');
    }
    return this.dateChipClass(display.date);
  }

  statusChipClass(status: LegalMatterStatus): string {
    if (status === 'active') {
      return 'bg-slate-100 text-slate-800 border-slate-300';
    }
    if (status === 'stayed') {
      return 'bg-slate-100 text-slate-800 border-slate-300';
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

  relativeDateLabel(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return 'Date not shown';
    }
    const days = courtDateDeltaDays(dateValue);
    if (days === null) {
      return dateValue;
    }
    if (days < -1) {
      return `Listed ${Math.abs(days)} days ago`;
    }
    if (days === -1) {
      return 'Listed yesterday';
    }
    if (days === 0) {
      return 'Listed today';
    }
    if (days === 1) {
      return 'Listed tomorrow';
    }
    if (days <= 7) {
      return `Listed in ${days} days`;
    }
    if (days <= 30) {
      return `Listed in ${days} days`;
    }
    return this.formatDate(dateValue);
  }

  matterRelativeDateLabel(matter: LegalMatter): string {
    const display = buildLegalCourtDateDisplay(matter);
    if (!display.date) {
      return display.hasTerminalLifecycle || matter.status === 'disposed' ? 'Listing not shown' : 'Date not shown';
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
    const display = legalListedDateLabel(dateValue);
    return legalDateTextClass(display.tone);
  }

  matterDateTextClass(matter: LegalMatter): string {
    const display = buildLegalCourtDateDisplay(matter);
    if (display.kind === 'listed_after_disposal' || display.kind === 'past_listed_after_disposal') {
      return 'text-slate-800';
    }
    if (display.kind === 'listed_while_stayed' || display.kind === 'past_listed_while_stayed') {
      return 'text-slate-800';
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

  matterObligationLine(matter: LegalMatter): string | null {
    const summary = matter.obligation_summary;
    if (!summary) {
      return null;
    }
    const parts = [
      summary.confirmed_past_due ? `${summary.confirmed_past_due} confirmed past due` : '',
      summary.candidate_past_suggested ? `${summary.candidate_past_suggested} suggested past date` : '',
      summary.candidates ? `${summary.candidates} to review` : '',
      summary.confirmed ? `${summary.confirmed} confirmed` : '',
      summary.proof_linked ? `${summary.proof_linked} proof linked` : '',
    ].filter(Boolean);
    return parts.length ? parts.join(' · ') : null;
  }

  matterDateLabel(matter: LegalMatter): string {
    return buildLegalCourtDateDisplay(matter).label;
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
      return '1 court update';
    }
    return `${count} court updates`;
  }

  hasMatterIntelligenceAttention(matter: LegalMatter): boolean {
    if (matter.brief_source_status === 'initial_import_settling') {
      return false;
    }
    return matter.brief_source_status === 'brief_update_available'
      || matter.brief_source_status === 'source_text_pending'
      || (matter.pending_brief_update_source_count ?? 0) > 0;
  }

  matterIntelligenceBadge(matter: LegalMatter): MatterIntelligenceBadge | null {
    if (this.hasMatterIntelligenceAttention(matter)) {
      if (matter.brief_source_status === 'source_text_pending') {
        return {
          icon: 'clock',
          label: 'Document text pending',
          className: 'border-sky-200 bg-sky-50 text-sky-800',
        };
      }
      return {
        icon: 'refresh-cw',
        label: 'Brief update available',
        className: 'border-slate-200 bg-white text-slate-700',
      };
    }
    return null;
  }

  importWarningNotices(preview: LegalMatterImportPreview): ImportWarningNotice[] {
    return (preview.warnings ?? [])
      .map(warning => this.importWarningNotice(warning))
      .filter((notice): notice is ImportWarningNotice => Boolean(notice))
      .slice(0, 3);
  }

  private importWarningNotice(warning: LegalProviderWarning): ImportWarningNotice | null {
    const code = String(warning.code ?? '').toLowerCase();
    if (code.includes('party')) {
      return {
        code: warning.code,
        message: 'Some court party details need review before saving.',
      };
    }
    if (code.includes('date') || code.includes('listing') || code.includes('hearing')) {
      return {
        code: warning.code,
        message: 'Some listed-date details need review before saving.',
      };
    }
    if (code.includes('provider') || code.includes('source') || code.includes('snapshot') || code.includes('raw_payload')) {
      return {
        code: warning.code,
        message: 'Some checked source details need review before saving.',
      };
    }
    return null;
  }

  private checkImportRefresh(refreshSnapshotId: string, pollCount: number, pollToken: number): void {
    this.store.checkImportRefresh(refreshSnapshotId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        if (!isLegalMatterImportPreview(result)) {
          this.handleImportRefreshStatus(result, pollToken, pollCount);
          return;
        }
        this.importRefreshStatus.set(null);
        this.cnrInput.set(result.court_record_facts.cnr_number ?? this.cnrInput().trim().toUpperCase());
        this.importRepresentationSelection.set(this.defaultRepresentationSelection(result));
        this.importError.set(null);
        this.toast.success({
          title: 'Latest court record found',
          message: 'Review the imported matter before saving.',
        });
      },
      error: error => {
        this.importRefreshStatus.set(null);
        if (this.isStaleImportRefreshError(error)) {
          this.store.clearPendingImportRefreshState();
          this.activeImportRefreshSnapshotId.set(null);
          this.importPollingPaused.set(false);
        }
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
    this.importRefreshStatus.set(refreshStatus);
    this.importRepresentationSelection.set(null);
    this.importError.set(null);
    this.cnrInput.set(refreshStatus.cnr_number || this.cnrInput().trim().toUpperCase());
    this.trackImportRefreshStatus(refreshStatus);

    if (pollCount === 0 && this.isImportRefreshPendingStatus(refreshStatus.status)) {
      this.toast.info({
        title: refreshStatus.candidate ? 'Court match found' : 'Checking latest court record',
        message: this.importRefreshNotice(refreshStatus),
      });
    }

    if (!this.isImportRefreshPendingStatus(refreshStatus.status)) {
      this.importPollingPaused.set(false);
      const title = refreshStatus.status === 'provider_unavailable'
        ? 'Court data unavailable'
        : refreshStatus.status === 'not_found_after_refresh'
          ? 'Court record not found'
          : 'Court record is still updating';
      this.toast.warning({ title, message: this.importRefreshNotice(refreshStatus) });
      return;
    }

    if (!refreshStatus.refresh_snapshot_id) {
      const message = 'Court record is still updating. Try again later.';
      this.importError.set(message);
      this.toast.warning({ title: 'Court record is still updating', message });
      return;
    }

    if (pollCount >= this.importRefreshMaxPolls) {
      this.importPollingPaused.set(true);
      this.toast.warning({
        title: 'Court record is still updating',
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

  private importRefreshNotice(refreshStatus: LegalMatterImportRefreshStatus): string {
    if (refreshStatus.status === 'provider_unavailable') {
      return 'Court data could not be checked right now. Try again later.';
    }
    if (refreshStatus.status === 'not_found_after_refresh') {
      return 'No matching court record was found after checking the provider.';
    }
    if (refreshStatus.status === 'refresh_timeout') {
      return 'Court record is still updating. Try again later.';
    }
    return refreshStatus.candidate
      ? 'Review the court match before saving.'
      : 'We will check again shortly.';
  }

  private restorePendingImportRefresh(): void {
    this.importRefreshRestored = true;
    const pending = this.store.restorePendingImportRefreshState();
    if (!pending?.refresh_snapshot_id) {
      return;
    }
    const currentCnr = normalizeCnrInput(this.cnrInput());
    const pendingCnr = normalizeCnrInput(pending.cnr_number);
    if (currentCnr && currentCnr !== pendingCnr) {
      return;
    }
    this.showImportPanel.set(true);
    this.cnrInput.set(pendingCnr);
    this.importRefreshStatus.set(pending.refresh_status);
    this.importRepresentationSelection.set(pending.representation_selection ?? null);
    this.importError.set(null);
    this.activeImportRefreshSnapshotId.set(pending.refresh_snapshot_id);
    this.importRefreshStartedAt.set(pending.started_at || Date.now());
    this.importRefreshElapsedSeconds.set(pending.elapsed_seconds || 0);
    this.importPollingPaused.set(false);
    this.importPollToken += 1;
    this.checkImportRefresh(pending.refresh_snapshot_id, 1, this.importPollToken);
  }

  private isImportRefreshPendingStatus(status: LegalMatterImportRefreshStatus['status']): boolean {
    return status === 'refreshing' || status === 'observed_case_detail';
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
    if (code === 'LEGAL_IMPORT_SNAPSHOT_NOT_FOUND' || code === 'LEGAL_IMPORT_SNAPSHOT_NOT_READY') {
      return 'This import check expired. Start the CNR check again.';
    }
    if (code === 'VALIDATION_ERROR') {
      return 'Check the import details and try again.';
    }
    return this.errorMessage(error, 'The court record could not be imported. Try again.');
  }

  private isStaleImportRefreshError(error: unknown): boolean {
    const code = this.errorCode(error);
    return code === 'LEGAL_IMPORT_SNAPSHOT_NOT_FOUND' || code === 'LEGAL_IMPORT_SNAPSHOT_NOT_READY';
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
