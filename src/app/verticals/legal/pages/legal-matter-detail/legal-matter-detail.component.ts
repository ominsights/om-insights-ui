/**
 * Legal matter detail page. It displays provider facts, lawyer-owned fields,
 * linked evidence, readiness/actions, sync state, and matter-scoped Ask AI entry points.
 */
import { NgClass, NgTemplateOutlet, SlicePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, forkJoin, of } from 'rxjs';
import { catchError, distinctUntilChanged, map, switchMap, tap } from 'rxjs/operators';
import { BusinessService } from '@core/services/business.service';
import { ToastService } from '@core/services/toast.service';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  CircleAlert,
  Clock3,
  Copy,
  FileText,
  Link2,
  ListChecks,
  LoaderCircle,
  NotebookPen,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  Pencil,
  Printer,
  RefreshCw,
  ScanSearch,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  ChevronDown, MoreHorizontal,
  Upload,
  X,
} from 'lucide-angular';
import { LegalMatterFormComponent } from '../../components/legal-matter-form/legal-matter-form.component';
import { MatterIntelligenceBriefComponent } from '../../components/matter-intelligence-brief/matter-intelligence-brief.component';
import { CourtEvidenceDrawerComponent } from '../../components/court-evidence-drawer/court-evidence-drawer.component';
import { MatterCourtOrdersPanelComponent } from '../../components/matter-court-orders-panel/matter-court-orders-panel.component';
import { MatterCourtUpdatesPanelComponent } from '../../components/matter-court-updates-panel/matter-court-updates-panel.component';
import { MatterDateBannerComponent } from '../../components/matter-date-banner/matter-date-banner.component';
import { MatterDocumentsPanelComponent } from '../../components/matter-documents-panel/matter-documents-panel.component';
import { MatterOverviewPanelComponent } from '../../components/matter-overview-panel/matter-overview-panel.component';
import { MatterPreparationPanelComponent } from '../../components/matter-preparation-panel/matter-preparation-panel.component';
import {
  CLIENT_ROLE_OPTIONS,
  COURT_TYPE_OPTIONS,
  DOCUMENT_ROLE_OPTIONS,
  LegalChangeSignal,
  LegalMatterCheckUpdatesResult,
  LegalMatter,
  LegalMatterDocumentLink,
  LegalMatterDocumentRole,
  LegalMatterPrimaryAction,
  LegalMatterDetailTab,
  LegalMatterFormPayload,
  LegalObligation,
  LegalObligationReviewRun,
  LegalReadinessPacket,
  LegalReadinessSection,
  LegalReadinessSource,
  LegalReadinessSourceType,
  LegalTimelineEvent,
  MATTER_STATUS_OPTIONS,
  MATTER_TYPE_OPTIONS,
  UpdateLegalMatterPayload,
  labelForOption,
} from '../../models/legal-matter.model';
import {
  CaseDiaryItem,
  CaseDiarySection,
  CaseOriginItem,
  CourtOrderRecord,
  HeroCourtDateState,
  MatterDocument,
  PreparationBrief,
  PreparationWarning,
  TimelineLinkedDocument,
  TimelineMonthGroup,
  TimelineYearGroup,
} from '../../models/legal-matter-detail-view.model';
import { LegalMatterStore } from '../../stores/legal-matter.store';
import { ConfirmDialogComponent, DocumentUploadModalComponent } from '@shared/components/modals';
import {
  buildLegalCourtDateDisplay,
  courtDateDeltaDays,
  legalCourtTodayIso,
  type LegalCourtDateDisplay,
} from '../../utils/court-date-display.util';
import { newLegalClientRequestId } from '../../utils/legal-client-request-id.util';
import { buildLegalCourtOrderRecords, legalSourceDisplayLabel, type ReadinessDisplayOptions } from '../../presentation';
import { buildLegalTimelineNarrative, normalizeTimelineText } from '../../presentation/legal-timeline-display.util';
import { isLegalMatterDetailTab, legalMatterPrimaryActionIcon } from '../../presentation/legal-matter-detail-presentation.util';

type MatterDetailTab = LegalMatterDetailTab;
type TimelineDisplayTier = 'highlighted' | 'normal' | 'compact';
type ObligationFilter = 'needs_review' | 'confirmed' | 'due_soon' | 'cannot_determine';
type ObligationReviewTone = 'idle' | 'running' | 'success' | 'warning' | 'danger';
type CourtSyncActionKind = 'sync' | 'review';
type LegalMatterUploadContext =
  | { kind: 'matter'; role: LegalMatterDocumentRole }
  | { kind: 'order'; role: 'order'; orderSearchText?: string }
  | { kind: 'timeline'; role: LegalMatterDocumentRole; eventId: string }
  | { kind: 'hearing-note'; role: LegalMatterDocumentRole }
  | { kind: 'proof'; role: LegalMatterDocumentRole; actionId: string };

interface UploadedDocumentRef {
  documentId: string;
  filename: string;
}

interface CourtSyncStatusCard {
  toneClass: string;
  icon: string;
  label: string;
  detail: string;
  meta: string;
  actionLabel: string;
  actionIcon: string;
  actionKind: CourtSyncActionKind;
  actionDisabled: boolean;
  actionReason: string | null;
}

interface RawProjectDocument {
  document_id?: string;
  id?: string;
  filename?: string;
  name?: string;
  status?: string;
  processing_error?: string | null;
  processingError?: string | null;
  created_at?: string;
  uploadedAt?: string;
}

interface RawProject {
  id: string;
  project_id?: string;
  name: string;
  documents?: RawProjectDocument[];
}

@Component({
  selector: 'app-legal-matter-detail',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    NgClass,
    NgTemplateOutlet,
    SlicePipe,
    LucideAngularModule,
    LegalMatterFormComponent,
    MatterIntelligenceBriefComponent,
    CourtEvidenceDrawerComponent,
    MatterCourtOrdersPanelComponent,
    MatterCourtUpdatesPanelComponent,
    MatterDateBannerComponent,
    MatterDocumentsPanelComponent,
    MatterOverviewPanelComponent,
    MatterPreparationPanelComponent,
    ConfirmDialogComponent,
    DocumentUploadModalComponent,
  ],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({
        ArrowLeft,
        ArrowRight,
        Check,
        CircleAlert,
        Clock3,
        Copy,
        FileText,
        Link2,
        ListChecks,
        LoaderCircle,
        NotebookPen,
        Pencil,
        Printer,
        RefreshCw,
        ScanSearch,
        Search,
        ShieldAlert,
        ShieldCheck,
        Sparkles,
        Trash2,
        ChevronDown, MoreHorizontal,
        Upload,
        X,
      }),
    },
  ],
  templateUrl: './legal-matter-detail.component.html',
  styleUrls: ['./legal-matter-detail.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalMatterDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(LegalMatterStore);
  private readonly businessService = inject(BusinessService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elementRef = inject(ElementRef);

  readonly matter = this.store.selectedMatter;
  readonly isLoading = this.store.isLoading;
  readonly isSaving = this.store.isSaving;
  readonly timeline = this.store.timeline;
  readonly obligations = computed(() => this.sortedObligations(this.store.obligations()));
  readonly dismissedObligations = this.store.dismissedObligations;
  readonly obligationPage = this.store.obligationPage;
  readonly changeSignals = this.store.changeSignals;
  readonly sourceSnapshot = this.store.sourceSnapshot;
  readonly isSourceSnapshotLoading = this.store.isSourceSnapshotLoading;
  readonly readinessPacket = this.store.readinessPacket;
  readonly intelligenceBrief = this.store.intelligenceBrief;
  readonly intelligenceStatus = this.store.intelligenceStatus;
  readonly intelligenceRefresh = this.store.intelligenceRefresh;
  readonly intelligenceError = this.store.intelligenceError;
  readonly isReadinessLoading = this.store.isReadinessLoading;
  readonly isPreparingReadiness = this.store.isPreparingReadiness;
  readonly isAugmentingReadiness = this.store.isAugmentingReadiness;
  readonly isIntelligenceLoading = this.store.isIntelligenceLoading;
  readonly isIntelligenceRefreshing = this.store.isIntelligenceRefreshing;
  readonly isCheckingUpdates = this.store.isCheckingUpdates;
  readonly isLoggingHearing = this.store.isLoggingHearing;
  readonly isReviewingObligationSources = this.store.isReviewingObligationSources;
  readonly isLoadingMoreObligations = this.store.isLoadingMoreObligations;
  readonly isWorkflowsLoading = this.store.isWorkflowsLoading;
  readonly lastObligationReviewRun = this.store.lastObligationReviewRun;
  readonly documentRoleOptions = DOCUMENT_ROLE_OPTIONS;
  readonly readinessDisplayOptions: ReadinessDisplayOptions = {
    formatDate: value => this.formatDate(value),
    formatDateTime: value => this.formatDateTime(value),
    humanSourceRef: value => this.humanSourceRef(value),
    titleCase: value => this.titleCase(value),
  };

  readonly isEditing = signal(false);
  readonly activeTab = signal<MatterDetailTab>('overview');
  private readonly hasExplicitTabSelection = signal(false);
  private readonly hasAppliedMatterDefaultTab = signal(false);
  readonly detailLoadError = signal<string | null>(null);
  readonly showDeleteConfirm = signal(false);
  readonly showHearingCapture = signal(false);
  readonly showCloseHearingCaptureConfirm = signal(false);
  readonly showSourceSnapshot = signal(false);
  readonly showActionsMenu = signal(false);
  readonly showCourtSyncResult = signal(false);
  readonly showReadinessDetail = signal(false);
  readonly uploadContext = signal<LegalMatterUploadContext | null>(null);
  readonly expandedTimelineEventIds = signal<Set<string>>(new Set<string>());
  readonly expandedTimelineYears = signal<Set<string>>(new Set<string>());
  readonly collapsedTimelineYears = signal<Set<string>>(new Set<string>());
  readonly editingObligationId = signal<string | null>(null);
  readonly obligationEditDescription = signal('');
  readonly obligationFilter = signal<ObligationFilter>('needs_review');
  readonly visibleObligationLimit = signal(50);
  readonly activeProofObligationId = signal<string | null>(null);
  readonly proofDocumentSearch = signal('');
  readonly proofDraftDocumentIds = signal<Record<string, string[]>>({});

  readonly daysUntilNextDate = computed(() => {
    const matter = this.matter();
    return courtDateDeltaDays(matter?.next_date);
  });

  readonly caseLifecycle = computed(() => this.matter()?.case_lifecycle ?? null);
  readonly hasTerminalLifecycle = computed(() => {
    const state = this.caseLifecycle()?.state;
    return state === 'disposed' || state === 'abated' || state === 'transferred';
  });
  readonly terminalLifecycleHasListing = computed(() => {
    const matter = this.matter();
    return Boolean(matter?.next_date && (this.hasTerminalLifecycle() || matter.status === 'disposed'));
  });

  readonly nextDateBannerTone = computed<'attention' | 'normal' | 'disposed' | 'stayed'>(() => {
    const matter = this.matter();
    const lifecycle = this.caseLifecycle();
    if ((this.hasTerminalLifecycle() || matter?.status === 'disposed') && !matter?.next_date) return 'disposed';
    if (lifecycle?.state === 'stayed' || matter?.status === 'stayed') return 'stayed';
    const days = this.daysUntilNextDate();
    if (days === null) return 'normal';
    if (days <= 3) return 'attention';
    return 'normal';
  });

  readonly heroCourtDateState = computed<HeroCourtDateState>(() => {
    const matter = this.matter();
    const lifecycle = this.caseLifecycle();

    if (!matter) {
      return {
        label: 'Case status',
        value: 'Loading',
        detail: 'Loading court facts.',
        source: '',
      };
    }

    const display = buildLegalCourtDateDisplay(matter);
    return {
      label: display.label,
      value: this.heroCourtDateValue(display, matter, lifecycle),
      detail: this.heroCourtDateDetail(display, matter, lifecycle),
      source: this.heroCourtDateSource(matter, display),
    };
  });

  readonly heroBannerDateLabel = computed(() => this.heroCourtDateState().label);
  readonly heroDateSourceLabel = computed(() => this.heroCourtDateState().source);
  readonly heroBannerDateValue = computed(() => this.heroCourtDateState().value);
  readonly nextDateLabel = computed(() => this.heroCourtDateState().detail);

  private heroCourtDateValue(
    display: LegalCourtDateDisplay,
    matter: LegalMatter,
    lifecycle: LegalMatter['case_lifecycle'],
  ): string {
    if (display.dateField === 'next_date') {
      return this.heroListedDateValue(display.date);
    }
    if (display.dateField === 'last_hearing_date') {
      return this.formatDate(display.date);
    }
    if (display.hasTerminalLifecycle || matter.status === 'disposed') {
      return this.lifecycleHeadline(lifecycle);
    }
    if (display.hasStayedLifecycle || matter.status === 'stayed') {
      return 'Stayed';
    }
    return 'Listing not shown';
  }

  private heroCourtDateDetail(
    display: LegalCourtDateDisplay,
    matter: LegalMatter,
    lifecycle: LegalMatter['case_lifecycle'],
  ): string {
    const days = display.listedDeltaDays;
    switch (display.kind) {
      case 'past_listed_after_disposal':
        return `${this.lifecycleHeadline(lifecycle)}; court record still has an old listed date. Verify whether any IA, compliance, or restoration step survived disposal.`;
      case 'listed_after_disposal':
        return `${this.lifecycleHeadline(lifecycle)}; court record still shows a listing. Verify pending IA/application before preparation.`;
      case 'past_listed_while_stayed':
        return `Case is stayed, but the provider still reports an old listed date ${Math.abs(days ?? 0)} day(s) ago. Verify if the stay was vacated or the listing changed.`;
      case 'listed_while_stayed':
        return 'Case is stayed, but court record still shows a listing. Verify stay status before preparation.';
      case 'past_listed':
        return this.pastListedDateDetail(matter, days ?? 0);
      case 'listed_today':
        return 'Court record lists this matter today. Confirm cause list/item number before court.';
      case 'next_listed':
        if (days === 1) {
          return 'Court record lists this matter tomorrow. Check the file and latest cause list before acting.';
        }
        return days !== null ? `Court record lists this matter in ${days} days.` : 'Next listing per court record.';
      case 'case_status':
        return display.hasStayedLifecycle || matter.status === 'stayed'
          ? 'Case stayed. Monitor for stay vacation or fresh listing.'
          : this.lifecycleDetail(lifecycle);
      case 'last_heard':
        return 'No next listed date is reported. Sync eCourts or check the cause list.';
      case 'awaiting_listing':
        return 'No next listed or last hearing date is reported by the court provider.';
    }
  }

  private heroListedDateValue(listedDate: string | null): string {
    return this.formatDate(listedDate);
  }

  private heroCourtDateSource(matter: LegalMatter | null | undefined, display: LegalCourtDateDisplay): string {
    if (!matter) {
      return '';
    }
    if (!display.date) {
      return '';
    }
    const source = display.dateField === 'next_date'
      ? matter.next_date_source || 'ecourts_india'
      : matter.provider || matter.import_provider || '';
    return this.nextDateSourceLabel(source);
  }

  private pastListedDateDetail(matter: LegalMatter, days: number): string {
    if (matter.sync_status === 'provider_unavailable') {
      return `Last known listed date was ${Math.abs(days)} day(s) ago. eCourts could not be checked on the latest attempt.`;
    }
    if (this.hasSyncFailure(matter)) {
      return `Last known listed date was ${Math.abs(days)} day(s) ago. Last court check failed; retry sync.`;
    }
    if (matter.last_synced_at && this.syncAgeDays(matter) <= 1) {
      return `Court provider still reports a listed date ${Math.abs(days)} day(s) ago. Verify the latest cause list or registry update before preparation.`;
    }
    if (days < -180) {
      return 'Court record has an old listed date. Sync eCourts or verify disposal/restoration status before preparation.';
    }
    return `Court record listed this matter ${Math.abs(days)} day(s) ago. Verify the latest listing before preparation.`;
  }

  readonly courtSyncShort = computed(() => {
    const matter = this.matter();
    if (!matter?.last_synced_at) return 'Never checked';
    const age = this.syncAgeDays(matter);
    if (age === 0) return 'Checked today';
    if (age === 1) return 'Checked yesterday';
    if (age < 7) return `Checked ${age}d ago`;
    return `${age}d old`;
  });
  readonly courtSyncStatus = computed<CourtSyncStatusCard | null>(() => {
    const matter = this.matter();
    return matter ? this.buildCourtSyncStatusCard(matter) : null;
  });

  readonly isSyncFresh = computed(() => {
    const matter = this.matter();
    if (!matter) return false;
    return this.syncAgeDays(matter) < 3;
  });
  readonly documents = signal<MatterDocument[]>([]);
  readonly linkedDocumentIds = signal<Set<string>>(new Set<string>());
  readonly documentRoles = signal<Record<string, LegalMatterDocumentRole>>({});
  readonly documentsLoading = signal(false);
  readonly documentSearch = signal('');
  readonly hearingDate = signal(this.todayIso());
  readonly hearingClientRequestId = signal(newLegalClientRequestId());
  readonly hearingOutcome = signal('');
  readonly hearingNextDate = signal('');
  readonly hearingDirections = signal('');
  readonly activeTimelineEventId = signal<string | null>(null);
  readonly hearingDocumentIds = signal<Set<string>>(new Set<string>());
  readonly initialHearingCaptureState = signal<string>('');
  readonly hearingOutcomeMaxLength = 500;
  readonly hearingDirectionsMaxCount = 10;

  readonly linkedDocuments = computed(() => this.documents().filter(document => this.linkedDocumentIds().has(document.id)));
  readonly matterProjectDocuments = computed(() => {
    const projectId = this.matter()?.linked_project_id;
    const linkedDocumentIds = this.linkedDocumentIds();
    if (!projectId) {
      return this.linkedDocuments();
    }
    return this.documents().filter(document =>
      document.projectId === projectId || linkedDocumentIds.has(document.id)
    );
  });
  readonly timelineForDisplay = computed(() =>
    [...this.timeline()].sort((left, right) => {
      const rightDate = right.event_date || '';
      const leftDate = left.event_date || '';
      if (rightDate !== leftDate) return rightDate.localeCompare(leftDate);
      return (right.created_at || '').localeCompare(left.created_at || '');
    })
  );
  readonly shouldGroupTimelineByYear = computed(() => this.timelineForDisplay().length > 15);
  readonly latestTimelineEventKeys = computed(() =>
    new Set(this.timelineForDisplay().slice(0, 3).map(event => this.timelineEventKey(event)))
  );
  readonly timelineNudgeEventKeys = computed(() => {
    const selected: string[] = [];
    for (const event of this.timelineForDisplay()) {
      if (!this.isTimelineNudgeCandidate(event)) {
        continue;
      }
      selected.push(this.timelineEventKey(event));
      if (selected.length >= 2) {
        break;
      }
    }
    return new Set(selected);
  });
  readonly timelineYearGroups = computed<TimelineYearGroup[]>(() => {
    const yearMap = new Map<string, LegalTimelineEvent[]>();
    for (const event of this.timelineForDisplay()) {
      const year = (event.event_date || '').slice(0, 4) || 'Unknown';
      if (!yearMap.has(year)) {
        yearMap.set(year, []);
      }
      yearMap.get(year)!.push(event);
    }
    return Array.from(yearMap.entries()).map(([year, events]) => ({
      year,
      count: events.length,
      months: this.timelineMonthGroup(events),
    }));
  });
  readonly linkedDocumentLinks = computed<LegalMatterDocumentLink[]>(() =>
    Array.from(this.linkedDocumentIds()).map(documentId => ({
      document_id: documentId,
      role: this.documentRoles()[documentId] ?? 'other',
    }))
  );
  readonly linkedOrderDocumentIds = computed(() =>
    this.linkedDocumentLinks()
      .filter(link => link.role === 'order')
      .map(link => link.document_id)
      .filter(Boolean)
  );
  readonly readyOrderDocumentIds = computed(() => {
    if (this.documentsLoading()) {
      return [];
    }
    const documentsById = new Map(this.documents().map(document => [document.id, document]));
    return this.linkedOrderDocumentIds().filter(documentId => {
      const document = documentsById.get(documentId);
      return Boolean(document && this.isProcessedDocumentStatus(document.status));
    });
  });
  readonly linkedOrderDocumentCount = computed(() => this.linkedOrderDocumentIds().length);
  readonly readyOrderDocumentCount = computed(() => this.readyOrderDocumentIds().length);
  readonly workflowRequiredDocumentIds = computed(() =>
    new Set(this.matterProjectDocuments()
      .filter(document => this.isDocumentRequiredByWorkflow(document.id))
      .map(document => document.id))
  );
  readonly canReviewObligationSources = computed(() =>
    Boolean(this.matter()) && !this.isReviewingObligationSources()
  );
  readonly hasObligationReviewStatus = computed(() =>
    Boolean(this.lastObligationReviewRun()) || this.isReviewingObligationSources()
  );
  readonly obligationReviewStatusTone = computed<ObligationReviewTone>(() => {
    const status = this.obligationReviewStatus();
    if (this.isReviewingObligationSources() || ['pending', 'queued', 'started'].includes(status)) {
      return this.isReviewingObligationSources() ? 'running' : 'warning';
    }
    if (status === 'failed') return 'danger';
    if (status === 'partial') return 'warning';
    if (status === 'completed') return 'success';
    return 'idle';
  });
  readonly obligationReviewStatusTitle = computed(() => {
    const status = this.obligationReviewStatus();
    if (this.isReviewingObligationSources() || ['pending', 'queued', 'started'].includes(status)) {
      return this.isReviewingObligationSources() ? 'Checking matter sources' : 'Review still in progress';
    }
    if (status === 'failed') return 'Source review needs attention';
    if (status === 'partial') return 'Source review finished with notes';
    if (status === 'completed') return 'Source review complete';
    return 'Source review ready';
  });
  readonly obligationReviewReadinessMessage = computed(() => {
    const run = this.lastObligationReviewRun();
    const status = (run?.status || '').toLowerCase();
    if (this.isReviewingObligationSources() || ['pending', 'queued', 'started'].includes(status)) {
      return this.isReviewingObligationSources()
        ? 'Checking current court record, timeline notes, linked files, and existing matter context.'
        : 'This is taking longer than usual. You can retry, or come back after a minute.';
    }
    if (status === 'completed' || status === 'partial') {
      const changed = (run?.candidates_created || 0) + (run?.candidates_updated || 0);
      if (changed > 0) {
        return `${changed} source-linked candidate${changed === 1 ? '' : 's'} added or refreshed in the review queue.`;
      }
      return 'Latest source review found no new obligation candidates.';
    }
    if (status === 'failed') {
      return this.safeProductMessage(
        run?.message,
        'Source review could not finish. Try again after matter sources are ready.'
      );
    }
    if (this.documentsLoading()) {
      return 'Linked files are still loading; available court record and matter notes can still be reviewed.';
    }
    return 'Review matter sources for obligations that should be confirmed, edited, or dismissed.';
  });
  readonly obligationReviewMeta = computed(() => {
    const run = this.lastObligationReviewRun();
    if (!run) {
      return ['Court record', 'Matter notes', 'Linked files', 'Existing ledger'];
    }
    const parts: string[] = [];
    const completedAt = run.completed_at || null;
    const startedAt = run.started_at || run.queued_at || null;
    if (completedAt) {
      parts.push(`Checked ${this.formatDateTime(completedAt)}`);
    } else if (startedAt) {
      parts.push(`Started ${this.formatDateTime(startedAt)}`);
    }
    const summary = this.obligationReviewCandidateSummary(run);
    if (summary) {
      parts.push(summary);
    }
    const coverage = this.extractionCoverageLabel(run);
    if (coverage) {
      parts.push(coverage);
    }
    return parts.length ? parts : ['Court record', 'Matter notes', 'Linked files', 'Existing ledger'];
  });
  readonly obligationReviewActionLabel = computed(() => {
    const status = this.obligationReviewStatus();
    if (this.isReviewingObligationSources()) return 'Reviewing';
    if (status === 'failed') return 'Retry review';
    if (status === 'completed' || status === 'partial') return 'Review again';
    if (['pending', 'queued', 'started'].includes(status)) return 'Check again';
    return 'Review sources';
  });
  readonly shouldForceObligationReview = computed(() => {
    const status = this.obligationReviewStatus();
    return status === 'failed' || status === 'completed' || status === 'partial';
  });
  readonly obligationEmptyTitle = computed(() => {
    const status = this.obligationReviewStatus();
    if (this.isReviewingObligationSources() || ['pending', 'queued', 'started'].includes(status)) {
      return 'Checking current sources';
    }
    if (status === 'failed') return 'Source review did not finish';
    if (status === 'completed' || status === 'partial') return 'No active obligations found';
    return 'No obligations in review yet';
  });
  readonly obligationEmptyMessage = computed(() => {
    const status = this.obligationReviewStatus();
    if (this.isReviewingObligationSources() || ['pending', 'queued', 'started'].includes(status)) {
      return 'Candidates will appear here when the source review finishes.';
    }
    if (status === 'failed') {
      return 'Retry after adding or checking matter sources. No candidates were saved from the last run.';
    }
    if (status === 'completed' || status === 'partial') {
      return 'The latest review found no active candidates in the current matter sources.';
    }
    return 'Start with the current court record, notes, linked files, and existing matter context.';
  });
  readonly hearingOutcomeCharacters = computed(() => this.hearingOutcome().trim().length);
  readonly hearingDirectionCount = computed(() => this.directionLines().length);
  readonly activeTimelineEvent = computed(() =>
    this.timeline().find(event => event.event_id === this.activeTimelineEventId()) ?? null
  );
  readonly canSaveHearingOutcome = computed(() =>
    this.hearingDate().trim().length > 0 &&
    this.hearingOutcomeCharacters() > 0 &&
    this.hearingOutcomeCharacters() <= this.hearingOutcomeMaxLength &&
    this.hearingDirectionCount() <= this.hearingDirectionsMaxCount
  );
  readonly openObligationCount = computed(() =>
    this.obligations().filter(obligation => this.canReviewObligation(obligation)).length
  );
  readonly unreviewedObligationCount = computed(() =>
    this.obligations().filter(obligation => this.canReviewObligation(obligation)).length
  );
  readonly confirmedObligationCount = computed(() =>
    this.obligations().filter(obligation => this.isOpenConfirmedObligation(obligation)).length
  );
  readonly dueSoonObligationCount = computed(() =>
    this.obligations().filter(obligation => this.isDueSoonObligation(obligation)).length
  );
  readonly cannotDetermineObligationCount = computed(() =>
    this.obligations().filter(obligation => this.isCannotDetermineObligation(obligation)).length
  );
  readonly dismissedObligationCount = computed(() => this.dismissedObligations().length);
  readonly loadedObligationCount = computed(() => this.obligations().length + this.dismissedObligations().length);
  readonly obligationTotalCount = computed(() => this.obligationPage()?.total ?? this.loadedObligationCount());
  readonly canLoadMoreObligations = computed(() =>
    this.loadedObligationCount() < this.obligationTotalCount()
  );
  readonly filteredObligations = computed(() => {
    const filter = this.obligationFilter();
    return this.obligations().filter(obligation => {
      if (filter === 'needs_review') {
        return this.canReviewObligation(obligation);
      }
      if (filter === 'confirmed') {
        return this.isOpenConfirmedObligation(obligation);
      }
      if (filter === 'due_soon') {
        return this.isDueSoonObligation(obligation);
      }
      return this.isCannotDetermineObligation(obligation);
    });
  });
  readonly visibleObligations = computed(() =>
    this.filteredObligations().slice(0, this.visibleObligationLimit())
  );
  readonly hiddenLoadedObligationCount = computed(() =>
    Math.max(this.filteredObligations().length - this.visibleObligations().length, 0)
  );
  readonly primaryAction = computed(() => {
    const action = this.matter()?.primary_action ?? null;
    return action?.key === 'sync_court_record' ? null : action;
  });
  readonly showSecondaryAskAction = computed(() => this.primaryAction()?.key !== 'ask_ai');
  readonly shouldOpenProjectDocuments = computed(() => {
    const summary = (this.matter()?.summary_line || '').toLowerCase();
    const actionKey = (this.primaryAction()?.key || '').toLowerCase();
    return Boolean(
      this.documentSearch().trim()
      || actionKey.includes('document')
      || actionKey.includes('order_pdf')
      || summary.includes('document')
      || summary.includes('pdf')
    );
  });
  readonly actionSentence = computed(() => {
    const matter = this.matter();
    if (!matter) return '';
    const unreviewedCount = this.unreviewedObligationCount();
    const days = this.daysUntilNextDate();
    const syncAge = this.syncAgeDays(matter);
    const lifecycle = this.caseLifecycle();

    if (this.hasTerminalLifecycle() || matter.status === 'disposed') {
      if (lifecycle?.next_action) return lifecycle.next_action || '';
      if (matter.next_date) {
        return 'Case is disposed but still has a listed date in the checked court record.';
      }
      return 'Case is disposed in the checked court record.';
    }
    if (matter.sync_status === 'provider_unavailable') {
      return 'eCourts could not be checked right now. Saved court facts are still shown.';
    }
    if (this.hasSyncFailure(matter)) {
      return 'Last eCourts check failed. Retry sync.';
    }
    if (!matter.last_synced_at) {
      return 'Court data has not been checked yet. Sync this matter.';
    }
    if (
      lifecycle?.state === 'active' &&
      lifecycle.urgency === 'watch' &&
      lifecycle.next_action &&
      !/^no next (?:hearing|listed) date/.test(lifecycle.next_action.toLowerCase())
    ) {
      return lifecycle.next_action;
    }
    if (unreviewedCount > 0) {
      return `${unreviewedCount} source-linked obligation candidate${unreviewedCount === 1 ? '' : 's'} found.`;
    }
    if (days !== null && days < -180) {
      return 'Last known listed date is over 6 months old in the checked court record.';
    }
    if (days !== null && days <= 1 && days >= 0 && !this.readinessPacket()) {
      return 'Matter is listed soon in the checked court record.';
    }
    if (days === null) {
      return 'No next listed date is in the checked court record.';
    }
    if (syncAge > 7) {
      return `Court data last checked ${syncAge} days ago.`;
    }
    return '';
  });
  readonly headerActionSentence = computed(() => this.actionSentence());
  readonly intelligenceBriefSummaryLine = computed(() => {
    const refresh = this.intelligenceRefresh();
    const matter = this.matter();
    const brief = this.intelligenceBrief();
    const sourceStatus = refresh?.brief_source_status || matter?.brief_source_status;

    if (this.isActiveMatterIntelligenceRefreshStatus(refresh?.refresh_status)) {
      return 'Brief refresh pending';
    }
    if (sourceStatus === 'initial_import_settling') {
      return 'Checking material';
    }
    if (sourceStatus === 'source_text_pending') {
      return 'Document text pending';
    }
    if (sourceStatus === 'brief_update_available' || refresh?.can_refresh) {
      return 'Update available';
    }
    if (brief) {
      return 'Brief current';
    }
    return 'Brief not ready';
  });
  readonly preparationActionHeading = computed(() =>
    this.hasTerminalLifecycle() ? 'Items to verify' : 'Preparation notes'
  );
  readonly packetFreshnessLabel = computed(() => {
    const packet = this.readinessPacket();
    if (!packet?.generated_at) return null;
    const generatedMs = this.parseBackendDateTimeMs(packet.generated_at);
    if (Number.isNaN(generatedMs)) return null;
    const ageDays = Math.floor((Date.now() - generatedMs) / 86_400_000);
    return ageDays === 0 ? 'Generated today.' : `Generated ${ageDays} day(s) ago.`;
  });
  readonly packetNeedsRegeneration = computed(() => {
    const packet = this.readinessPacket();
    if (!packet?.generated_at) return false;
    const generatedMs = this.parseBackendDateTimeMs(packet.generated_at);
    if (Number.isNaN(generatedMs)) return false;
    const matter = this.matter();
    const sourceStatus = matter?.brief_source_status ?? '';
    const isFirstImportSettling = sourceStatus === 'initial_import_settling';
    const hasMatterSourceDelta =
      !isFirstImportSettling && (
        ['brief_update_available', 'source_text_pending'].includes(sourceStatus) ||
        Number(matter?.pending_brief_update_source_count || 0) > 0
      );
    const timeline = this.timeline();
    const obligations = this.obligations();
    const hasNewerTimeline = timeline.some(e => {
      const eventMs = this.parseBackendDateTimeMs(e.created_at || e.event_date);
      return !Number.isNaN(eventMs) && eventMs > generatedMs;
    });
    const hasNewerObligations = obligations.some(o => {
      const createdMs = this.parseBackendDateTimeMs(o.created_at);
      return !Number.isNaN(createdMs) && createdMs > generatedMs;
    });
    return hasMatterSourceDelta || hasNewerTimeline || hasNewerObligations;
  });
  readonly readinessAttentionBanner = computed(() => {
    const days = this.daysUntilNextDate();
    if (days === null || days > 3 || days < 0) return null;
    const packet = this.readinessPacket();
    if (packet && !this.packetNeedsRegeneration()) return null;
    return `Listed in ${days} day(s). ${packet ? 'Preparation note can be updated.' : 'No preparation note generated.'}`;
  });
  readonly hearingOutcomePresets = ['Adjourned', 'Arguments', 'Order passed', 'Final hearing', 'Ex-parte', 'Other'];
  readonly newChangeSignals = computed(() =>
    this.changeSignals().filter(changeSignal => changeSignal.is_new_since_last_review)
  );
  readonly newChangeSignalCount = computed(() => this.newChangeSignals().length);
  readonly visibleChangeSignals = computed(() =>
    [...this.newChangeSignals()].sort((left, right) =>
      this.changeSignalPriority(left) - this.changeSignalPriority(right)
    ).slice(0, 3)
  );
  readonly hiddenChangeSignalCount = computed(() =>
    Math.max(this.newChangeSignalCount() - this.visibleChangeSignals().length, 0)
  );
  readonly caseAtAGlanceSections = computed<CaseDiarySection[]>(() => {
    const matter = this.matter();
    if (!matter) {
      return [];
    }

    const courtItems: CaseDiaryItem[] = [
      this.diaryItem('Court', matter.court_name || '-', [
        matter.court_type ? this.courtTypeLabel(matter) : '',
      ].filter(Boolean).join(' · ')),
      this.diaryItem('Before', this.judgeBenchLabel(matter)),
      this.diaryItem('Case no.', matter.case_number || '-', matter.cnr_number ? `CNR ${matter.cnr_number}` : ''),
      this.diaryItem('Case type', this.caseTypeTopLineLabel(matter)),
    ];

    const partyItems: CaseDiaryItem[] = [
      this.diaryItem('Your side', this.representedPartyLabel(matter), this.representationSubLabel(matter)),
      this.diaryItem('Opposite side', matter.opponent_name || '-'),
      this.diaryItem('Your advocate', this.listOrDash(matter.advocates)),
      this.diaryItem('Opp. advocate', this.listOrDash(matter.respondent_advocates)),
    ];

    const courtDateItem = this.caseDiaryCourtDateItem(matter);
    const dateItems: CaseDiaryItem[] = [
      this.diaryItem('Filed', this.formatDate(matter.filing_date)),
      this.diaryItem('Registered', this.formatDate(matter.registration_date)),
      this.diaryItem('First heard', this.formatDate(matter.first_hearing_date)),
      this.diaryItem('Last heard', this.formatDate(matter.last_hearing_date)),
      ...(courtDateItem ? [courtDateItem] : []),
    ];

    const activityItems: CaseDiaryItem[] = [
      this.diaryItem('Hearings', this.hearingCountLabel(matter)),
      this.diaryItem('Orders', this.orderCountDisplayLabel(matter)),
    ];

    return [
      { title: 'Court', items: courtItems },
      { title: 'Parties', items: partyItems },
      { title: 'Key dates', items: dateItems },
      { title: 'Activity', items: activityItems },
    ].map(section => ({
      ...section,
      items: section.items.filter(item => item.value && item.value !== '-'),
    })).filter(section => section.items.length);
  });
  readonly legalContextItems = computed(() => []);
  readonly matterDetailItems = computed<CaseDiaryItem[]>(() => {
    const matter = this.matter();
    if (!matter) {
      return [];
    }
    return [
      this.diaryItem('Case type', matter.case_type_full || matter.case_type || '-'),
      this.diaryItem('Matter type', this.matterTypeLabel(matter)),
      this.diaryItem('Case number', matter.case_number || '-'),
      this.diaryItem('CNR number', matter.cnr_number || '-'),
      this.diaryItem('Filing number', matter.filing_number || '-'),
      this.diaryItem('Registration number', matter.registration_number || '-'),
      this.diaryItem('Filing date', this.formatDate(matter.filing_date)),
      this.diaryItem('Limitation', this.matterLimitationLabel(matter)),
      this.diaryItem('Court data updated', this.providerFreshnessLabel(matter)),
      this.diaryItem('Judge / Bench', matter.judges?.join(', ') || '-'),
      this.diaryItem('Practice area', matter.practice_area || '-'),
    ].filter(item => item.value && item.value !== '-');
  });
  readonly caseOriginItems = computed<CaseOriginItem[]>(() => {
    const matter = this.matter();
    if (!matter) {
      return [];
    }
    const items: CaseOriginItem[] = [];

    if (matter.filing_date) {
      items.push({ label: 'Filed', value: this.formatDate(matter.filing_date), detail: matter.filing_number || '' });
    }
    if (matter.registration_date || matter.registration_number) {
      const registrationDate = this.formatDate(matter.registration_date);
      items.push({
        label: 'Registered',
        value: registrationDate !== '-' ? registrationDate : matter.registration_number || '',
        detail: registrationDate !== '-' ? matter.registration_number || '' : '',
      });
    }
    if (matter.first_hearing_date) {
      items.push({ label: 'First hearing', value: this.formatDate(matter.first_hearing_date) });
    }
    return items.filter(item => item.value);
  });
  readonly timelineHeaderSummary = computed(() => {
    const matter = this.matter();
    const parts = [
      this.countLabel(this.timeline().length, 'court event'),
      this.countLabel(this.courtOrderRecords().length, 'order'),
      matter?.filing_date ? `Filed ${this.formatDate(matter.filing_date)}` : '',
    ].filter(Boolean);
    return parts.join(' · ') || 'Court history';
  });
  readonly filteredDocuments = computed(() => {
    const query = this.documentSearch().trim().toLowerCase();
    if (!query) {
      return this.matterProjectDocuments();
    }
    return this.matterProjectDocuments().filter(document =>
      document.name.toLowerCase().includes(query) ||
      document.projectName.toLowerCase().includes(query)
    );
  });
  readonly readinessSections = computed(() =>
    (this.readinessPacket()?.sections ?? []).filter(section => section.section_key !== 'source_list')
  );
  readonly fullReadinessDetailSections = computed(() =>
    this.readinessSections()
  );
  readonly readinessGeneratedSummary = computed(() => {
    const packet = this.readinessPacket();
    return packet ? this.readinessGeneratedLabel(packet) : '';
  });
  readonly aiReadinessSections = computed(() => {
    const sections = this.readinessPacket()?.sections ?? [];
    return {
      lastOrder: sections.find(section => section.section_key === 'last_order_summary') ?? null,
      nextHearing: sections.find(section => section.section_key === 'next_hearing_preparation') ?? null,
      missingInputs: sections.find(section => section.section_key === 'missing_untrusted_inputs') ?? null,
    };
  });
  readonly readinessFeedbackPrompt = computed(() =>
    String(this.readinessPacket()?.missed_important_feedback?.['prompt'] || 'Did we miss anything important?')
  );
  readonly readinessSourcesPreview = computed(() => {
    const seen = new Set<string>();
    const sources: LegalReadinessSource[] = [];
    const priority: Record<LegalReadinessSourceType, number> = {
      court_order: 0,
      uploaded_document: 1,
      obligation: 2,
      timeline_event: 3,
      change_signal: 4,
      matter_field: 5,
      authority: 6,
    };
    const orderedSources = [...(this.readinessPacket()?.source_list ?? [])].sort((left, right) =>
      (priority[left.source_type] ?? 99) - (priority[right.source_type] ?? 99)
    );
    for (const source of orderedSources) {
      const readableSource = this.humanSourceRef(source.source_ref);
      const key = `${source.source_type}:${source.provider}:${readableSource}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      sources.push(source);
      if (sources.length >= 6) {
        break;
      }
    }
    return sources;
  });
  readonly courtOrderRecords = computed(() => {
    return buildLegalCourtOrderRecords({
      snapshot: this.sourceSnapshot(),
      obligations: this.obligations(),
      formatDate: value => this.formatDate(value),
      humanSourceRef: value => this.humanSourceRef(value),
    });
  });
  readonly readinessWarnings = computed(() => {
    const packet = this.readinessPacket();
    if (!packet) {
      return [];
    }
    return this.uniqueStrings([
      ...packet.staleness_warnings.map(warning => this.readinessNoticeMessage(`staleness:${warning}`)),
      ...packet.warnings.map(warning => this.readinessNoticeMessage(warning)),
    ].filter(Boolean));
  });
  readonly preparationBrief = computed<PreparationBrief | null>(() => {
    const packet = this.readinessPacket();
    const matter = this.matter();
    if (!packet || !matter) {
      return null;
    }
    const sections = this.aiReadinessSections();
    const actionableWarnings = this.actionablePreparationWarnings(packet);
    const missing = this.briefMissingItems(sections.missingInputs, actionableWarnings).slice(0, 3);
    const visibleWarnings = actionableWarnings
      .filter(warning => !missing.some(item => item.toLowerCase() === this.toShortSentence(warning).toLowerCase()))
      .slice(0, Math.max(0, 3 - missing.length));
    const actions = this.briefActionItems(sections.nextHearing, missing, visibleWarnings).slice(0, 4);
    const checkedLine = [
      `Checked ${this.formatDateTime(packet.generated_at)}`,
      this.orderCountLabel(this.readyOrderDocumentCount()),
      `${this.timeline().length} court events`,
    ].filter(Boolean).join(' · ');
    const lastOrder = this.briefSectionText(sections.lastOrder, '');

    return {
      checkedLine,
      lastOrder,
      hasLastOrder: Boolean(lastOrder),
      actions,
      missing,
      warnings: visibleWarnings,
      sourceLine: this.preparationSourceLine(packet),
      isCurrent: !this.packetNeedsRegeneration() && missing.length === 0 && visibleWarnings.length === 0,
      needsOrderPdf: this.linkedOrderDocumentCount() === 0,
      aiUnavailable: packet.ai_sections_included === false || packet.degradation_level === 'full',
    };
  });
  readonly preparationAlertCount = computed(() => {
    const brief = this.preparationBrief();
    return brief ? brief.missing.length + brief.warnings.length : this.readinessWarnings().slice(0, 3).length;
  });

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.showActionsMenu()) {
      const target = event.target as HTMLElement;
      const actionsMenu = this.elementRef.nativeElement.querySelector('.actions-menu');
      const actionsButton = this.elementRef.nativeElement.querySelector('[class*="btn-secondary"][class*="px-2"]');
      if (actionsMenu && !actionsMenu.contains(target) && actionsButton && !actionsButton.contains(target)) {
        this.showActionsMenu.set(false);
      }
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showSourceSnapshot()) {
      this.closeSourceSnapshot();
      return;
    }
    if (this.showDeleteConfirm()) {
      this.cancelDelete();
      return;
    }
    if (this.showHearingCapture()) {
      this.closeHearingCapture();
      return;
    }
    if (this.showActionsMenu()) {
      this.showActionsMenu.set(false);
    }
  }

  ngOnInit(): void {
    this.loadDocuments();
    this.applyTabFromQueryParam();
    this.route.paramMap.pipe(
      map(params => params.get('matterId')),
      distinctUntilChanged(),
      switchMap(matterId => {
        if (!matterId) {
          void this.router.navigate(['/my/business/vertical/legal/matters']);
          return EMPTY;
        }

        this.resetRouteState();
        this.applyTabFromQueryParam();
        this.detailLoadError.set(null);
        return this.store.loadMatter(matterId).pipe(
          tap(matter => {
            this.detailLoadError.set(null);
            this.hydrateDocumentLinks(matter);
            this.applyDefaultTabForMatter(matter);
            this.store.loadMatterWorkflows(matter.matter_id);
            this.store.loadLatestReadinessPacket(matter.matter_id);
            this.store.loadMatterIntelligence(matter.matter_id);
          }),
          catchError(error => {
            const message = this.detailLoadErrorMessage(error);
            this.detailLoadError.set(message);
            this.toast.error({ title: 'Could not open matter', message });
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
  }

  loadDocuments(): void {
    this.documentsLoading.set(true);
    this.businessService.getProjectsWithDocuments({ forceRefresh: true }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: projects => {
        const documents: MatterDocument[] = [];
        for (const project of projects as unknown as RawProject[]) {
          const projectId = project.project_id ?? project.id;
          for (const document of project.documents ?? []) {
            const id = document.document_id ?? document.id;
            const name = document.filename ?? document.name;
            if (!id || !name || !projectId) {
              continue;
            }
            documents.push({
              id,
              name,
              projectId,
              projectName: project.name,
              status: document.status ?? '',
              processingError: document.processing_error ?? document.processingError ?? null,
              uploadedAt: document.created_at ?? document.uploadedAt ?? '',
            });
          }
        }
        const loadedIds = new Set(documents.map(document => document.id));
        const linkedPlaceholders = this.documents().filter(document =>
          this.linkedDocumentIds().has(document.id) && !loadedIds.has(document.id)
        );
        this.documents.set([...linkedPlaceholders, ...documents]);
        this.documentsLoading.set(false);
      },
      error: () => {
        this.documents.set([]);
        this.documentsLoading.set(false);
      },
    });
  }

  retryMatterLoad(): void {
    const matterId = this.route.snapshot.paramMap.get('matterId');
    if (!matterId) {
      void this.router.navigate(['/my/business/vertical/legal/matters']);
      return;
    }

    this.resetRouteState();
    this.detailLoadError.set(null);
    this.store.loadMatter(matterId).pipe(
      tap(matter => {
        this.detailLoadError.set(null);
        this.hydrateDocumentLinks(matter);
        this.applyDefaultTabForMatter(matter);
        this.store.loadMatterWorkflows(matter.matter_id);
        this.store.loadLatestReadinessPacket(matter.matter_id);
        this.store.loadMatterIntelligence(matter.matter_id);
      }),
      catchError(error => {
        const message = this.detailLoadErrorMessage(error);
        this.detailLoadError.set(message);
        this.toast.error({ title: 'Still cannot open matter', message });
        return EMPTY;
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
  }

  focusDocumentSearchForOrder(order: CourtOrderRecord): void {
    this.activeTab.set('overview');
    this.documentSearch.set(order.searchText);
    setTimeout(() => {
      this.elementRef.nativeElement.querySelector('#linked-documents')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    this.toast.info({
      title: 'Link order document',
      message: `Search filtered for "${order.searchText}". Select the PDF and set its role to Order to use it in preparation.`,
    });
  }

  updateMatter(payload: LegalMatterFormPayload): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }

    const update: UpdateLegalMatterPayload = {
      ...payload,
      linked_document_ids: Array.from(this.linkedDocumentIds()),
    };

    this.store.updateMatter(matter.matter_id, update).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updatedMatter => {
        this.hydrateDocumentLinks(updatedMatter);
        this.isEditing.set(false);
        this.toast.success({ title: 'Matter updated', message: 'Changes saved.' });
      },
      error: () => {
        this.toast.error({ title: 'Could not save matter', message: 'Please try again.' });
      },
    });
  }

  toggleDocument(documentId: string, checked: boolean): void {
    this.linkedDocumentIds.update(current => {
      const next = new Set(current);
      if (checked) {
        next.add(documentId);
        this.documentRoles.update(roles => ({ ...roles, [documentId]: roles[documentId] ?? 'other' }));
      } else {
        next.delete(documentId);
        this.documentRoles.update(roles => {
          const { [documentId]: _removed, ...rest } = roles;
          return rest;
        });
      }
      return next;
    });
  }

  setDocumentRole(documentId: string, role: LegalMatterDocumentRole | string): void {
    const safeRole = this.isDocumentRole(role) ? role : 'other';
    this.linkedDocumentIds.update(current => {
      const next = new Set(current);
      next.add(documentId);
      return next;
    });
    this.documentRoles.update(roles => ({ ...roles, [documentId]: safeRole }));
  }

  saveDocumentLinks(): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }

    this.store.linkDocuments(matter.matter_id, this.linkedDocumentLinks()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updatedMatter => {
        this.hydrateDocumentLinks(updatedMatter);
        this.toast.success({ title: 'Documents linked', message: 'Matter document links updated.' });
      },
      error: () => {
        this.toast.error({ title: 'Could not link documents', message: 'Please try again.' });
      },
    });
  }

  openUploadForMatter(role: LegalMatterDocumentRole = 'other'): void {
    this.uploadContext.set({ kind: 'matter', role });
  }

  openUploadForOrder(order?: CourtOrderRecord): void {
    this.uploadContext.set({
      kind: 'order',
      role: 'order',
      orderSearchText: order?.searchText || order?.title,
    });
  }

  openUploadForTimeline(event: LegalTimelineEvent): void {
    if (!event.event_id) {
      this.toast.error({ title: 'Could not upload for this event', message: 'This timeline event is not ready for file linking.' });
      return;
    }
    this.uploadContext.set({ kind: 'timeline', role: 'other', eventId: event.event_id });
  }

  openUploadForHearingNote(): void {
    this.uploadContext.set({ kind: 'hearing-note', role: 'other' });
  }

  openUploadForProof(obligation: LegalObligation): void {
    if (!obligation.action_id) {
      this.toast.error({ title: 'Could not upload proof', message: 'This obligation is not ready for proof linking.' });
      return;
    }
    this.uploadContext.set({ kind: 'proof', role: 'evidence', actionId: obligation.action_id });
  }

  closeUploadModal(): void {
    this.uploadContext.set(null);
  }

  onMatterDocumentsUploaded(documents: UploadedDocumentRef[]): void {
    const matter = this.matter();
    const context = this.uploadContext();
    this.uploadContext.set(null);
    const uploadedDocs = documents.filter(document => document.documentId);
    if (!matter || uploadedDocs.length === 0 || !context) {
      if (uploadedDocs.length) {
        this.loadDocuments();
      }
      return;
    }

    const links = this.mergedDocumentLinks(uploadedDocs, context.role);
    this.store.linkDocuments(matter.matter_id, links).pipe(
      switchMap(updatedMatter => {
        this.hydrateDocumentLinks(updatedMatter);
        this.addUploadedDocumentPlaceholders(uploadedDocs, updatedMatter, context.role);
        return this.applyUploadContextLinks(context, uploadedDocs, updatedMatter);
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => {
        this.loadDocuments();
        this.toast.success({
          title: 'File linked',
          message: this.uploadCompletionMessage(context, uploadedDocs.length),
        });
      },
      error: () => {
        this.loadDocuments();
        this.toast.error({
          title: 'File uploaded',
          message: this.uploadLinkFailureMessage(context),
        });
      },
    });
  }

  private mergedDocumentLinks(
    documents: UploadedDocumentRef[],
    role: LegalMatterDocumentRole,
  ): LegalMatterDocumentLink[] {
    const byDocumentId = new Map(this.linkedDocumentLinks().map(link => [link.document_id, link]));
    for (const document of documents) {
      byDocumentId.set(document.documentId, {
        document_id: document.documentId,
        role,
      });
    }
    return Array.from(byDocumentId.values());
  }

  private addUploadedDocumentPlaceholders(
    documents: UploadedDocumentRef[],
    matter: LegalMatter,
    role: LegalMatterDocumentRole,
  ): void {
    const existingIds = new Set(this.documents().map(document => document.id));
    const now = new Date().toISOString();
    const uploaded: MatterDocument[] = documents
      .filter(document => !existingIds.has(document.documentId))
      .map(document => ({
        id: document.documentId,
        name: document.filename,
        projectId: matter.linked_project_id || '',
        projectName: 'Uploaded files',
        status: 'uploaded',
        uploadedAt: now,
      }));
    if (uploaded.length) {
      this.documents.update(current => [...uploaded, ...current]);
    }
    this.linkedDocumentIds.update(current => new Set([...current, ...documents.map(document => document.documentId)]));
    this.documentRoles.update(roles => {
      const next = { ...roles };
      for (const document of documents) {
        next[document.documentId] = role;
      }
      return next;
    });
  }

  private applyUploadContextLinks(
    context: LegalMatterUploadContext,
    documents: UploadedDocumentRef[],
    matter: LegalMatter,
  ) {
    if (context.kind === 'timeline') {
      const calls = documents.map(document =>
        this.store.linkTimelineDocument(matter.matter_id, context.eventId, {
          document_id: document.documentId,
          role: context.role,
        })
      );
      return calls.length ? forkJoin(calls) : of(null);
    }

    if (context.kind === 'hearing-note') {
      this.hearingDocumentIds.update(current => new Set([...current, ...documents.map(document => document.documentId)]));
      return of(null);
    }

    if (context.kind === 'proof') {
      const obligation = this.obligations().find(item => item.action_id === context.actionId);
      if (!obligation) {
        return of(null);
      }
      const key = this.obligationKey(obligation);
      const proofIds = new Set([
        ...(obligation.proof_document_ids ?? []),
        ...(this.proofDraftDocumentIds()[key] ?? []),
        ...documents.map(document => document.documentId),
      ]);
      return this.store.linkObligationProofDocuments(
        matter.matter_id,
        context.actionId,
        Array.from(proofIds).sort()
      ).pipe(
        tap(() => {
          this.proofDraftDocumentIds.update(drafts => {
            const next = { ...drafts };
            delete next[key];
            return next;
          });
          this.activeProofObligationId.set(null);
          this.proofDocumentSearch.set('');
        })
      );
    }

    return of(null);
  }

  private uploadCompletionMessage(context: LegalMatterUploadContext, count: number): string {
    const label = count === 1 ? 'file' : 'files';
    if (context.kind === 'timeline') {
      return `${count} ${label} uploaded and linked to this timeline event.`;
    }
    if (context.kind === 'proof') {
      return `${count} ${label} uploaded and linked as proof.`;
    }
    if (context.kind === 'hearing-note') {
      return `${count} ${label} uploaded. Save the hearing note to keep the hearing-specific link.`;
    }
    if (context.kind === 'order') {
      return `${count} order ${label} uploaded and linked to this matter. Document text will appear when ready.`;
    }
    return `${count} ${label} uploaded and linked to this matter.`;
  }

  private uploadLinkFailureMessage(context: LegalMatterUploadContext): string {
    if (context.kind === 'timeline') {
      return 'The file was uploaded, but it could not be linked to this timeline event. Try linking it from the event.';
    }
    if (context.kind === 'proof') {
      return 'The file was uploaded, but it could not be saved as proof. Try linking it from the proof picker.';
    }
    if (context.kind === 'hearing-note') {
      return 'The file was uploaded, but it could not be added to the hearing note. Save the note after selecting it again.';
    }
    return 'The file was uploaded, but the matter link could not be fully saved. Try linking it from project documents.';
  }

  checkForUpdates(): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }

    this.showCourtSyncResult.set(true);
    this.store.checkForUpdates(matter.matter_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        this.hydrateDocumentLinks(result.matter);
        this.store.loadMatterWorkflows(matter.matter_id);
        if (result.status === 'no_cnr') {
          this.toast.info({
            title: 'CNR needed',
            message: this.courtCheckStatusNotice(result),
          });
          return;
        }
        if (result.status === 'provider_unavailable') {
          this.toast.warning({
            title: 'Court check unavailable',
            message: this.courtCheckStatusNotice(result),
          });
          return;
        }
        if (result.status === 'refresh_requested' || result.status === 'refreshing') {
          this.toast.info({
            title: 'Court record is still updating',
            message: this.courtCheckStatusNotice(result),
          });
          return;
        }
        if (result.status === 'refresh_timeout' || result.status === 'not_found_after_refresh') {
          this.toast.warning({
            title: 'Court record is still updating',
            message: this.courtCheckStatusNotice(result),
          });
          return;
        }
        this.toast.success({
          title: result.changed ? 'Court updates found' : 'Court record checked',
          message: result.changed
            ? this.courtUpdateSummary(result)
            : this.noCourtUpdateMessage(result),
        });
      },
      error: () => {
        this.toast.error({ title: 'Could not check updates', message: 'Provider refresh is unavailable right now.' });
      },
    });
  }

  handleCourtSyncAction(sync: CourtSyncStatusCard): void {
    if (sync.actionDisabled) {
      return;
    }
    if (sync.actionKind === 'review') {
      this.setTab('overview');
      document.getElementById('court-updates-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    this.checkForUpdates();
  }

  prepareReadinessPacket(): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }

    this.activeTab.set('readiness');
    this.store.prepareReadinessPacket(matter.matter_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: packet => {
        this.toast.success({
          title: 'Preparation note available',
          message: 'Core checklist is available. Linked orders are being checked now.',
        });
        this.store.augmentReadinessPacket(matter.matter_id, packet.packet_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: augmented => {
            if (augmented.ai_sections_included) {
              this.toast.success({
                title: 'Preparation detail added',
                message: 'Linked material details were added for review.',
              });
              return;
            }
            this.toast.info({
              title: 'Linked material check completed',
              message: 'No additional preparation details were added.',
            });
          },
          error: () => {
            this.toast.info({
              title: 'Preparation detail unavailable',
              message: 'The source-checkable packet stays visible for review.',
            });
          },
        });
      },
      error: () => {
        this.toast.error({ title: 'Could not prepare packet', message: 'Please try again.' });
      },
    });
  }

  askAboutMatter(): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }
    this.router.navigate(['/my/chat'], {
      queryParams: {
        matter_id: matter.matter_id,
        matter_title: matter.title,
        linked_documents: matter.linked_document_ids?.length ?? 0,
      },
    });
  }

  handlePrimaryAction(action: LegalMatterPrimaryAction | null): void {
    if (!action || action.disabled) {
      return;
    }

    const matter = this.matter();
    if (!matter) {
      return;
    }

    if (action.key === 'ask_ai') {
      this.askAboutMatter();
      return;
    }
    if (action.key === 'sync_court_record') {
      this.checkForUpdates();
      return;
    }
    if (action.key === 'capture_outcome') {
      this.setTab('timeline');
      this.openStandaloneHearingCapture();
      return;
    }
    if (action.key === 'prepare_for_hearing') {
      this.setTab('readiness');
      return;
    }
    if (action.target_tab && isLegalMatterDetailTab(action.target_tab)) {
      this.setTab(action.target_tab);
      return;
    }
    if (action.route) {
      void this.router.navigate([action.route], { queryParams: action.query_params ?? undefined });
    }
  }

  primaryActionIcon(action: LegalMatterPrimaryAction | null): string {
    return legalMatterPrimaryActionIcon(action);
  }

  refreshMatterIntelligence(): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }

    this.store.refreshMatterIntelligence(matter.matter_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        const status = response.status.run_status;
        const refresh = response.refresh;
        if (status === 'queued' || status === 'pending' || this.isActiveMatterIntelligenceRefreshStatus(refresh.refresh_status)) {
          this.toast.info({
            title: 'Brief refresh started',
            message: 'Matter intelligence will update when the brief refresh completes.',
          });
          return;
        }
        if (refresh.refresh_mode === 'no_new_sources') {
          this.toast.info({
            title: 'Checked sources are current',
            message: refresh.source_delta_summary?.headline || 'No new checked source material was found for this matter.',
          });
          return;
        }
        this.toast.success({
          title: 'Brief updated',
          message: refresh.source_delta_summary?.headline || 'Matter intelligence has been refreshed from the latest available sources.',
        });
      },
      error: () => {
        this.toast.error({
          title: 'Could not refresh brief',
          message: 'Check source material and try again.',
        });
      },
    });
  }

  private isActiveMatterIntelligenceRefreshStatus(status: string | null | undefined): boolean {
    return status === 'queued' || status === 'running' || status === 'in_progress' || status === 'processing';
  }

  openSourceSnapshot(): void {
    const matter = this.matter();
    if (!matter?.import_snapshot_id && !matter?.last_refresh_snapshot_id) {
      this.toast.error({ title: 'No source snapshot', message: 'No court evidence snapshot is linked to this matter.' });
      return;
    }

    this.showSourceSnapshot.set(true);
    this.store.loadSourceSnapshot(matter.matter_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      error: () => {
        this.toast.error({ title: 'Source unavailable', message: 'The import source could not be opened.' });
      },
    });
  }

  closeSourceSnapshot(): void {
    this.showSourceSnapshot.set(false);
    this.store.clearSourceSnapshot();
  }

  printReadinessPacket(): void {
    window.print();
  }

  toggleReadinessDetail(): void {
    this.showReadinessDetail.update(value => !value);
  }

  copyPreparationBrief(): void {
    const text = this.preparationBriefText();
    if (!text) {
      this.toast.info({ title: 'Nothing to copy', message: 'Prepare the hearing note first.' });
      return;
    }

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => this.toast.success({ title: 'Preparation note copied', message: 'Plain text is ready to paste into WhatsApp or SMS.' }),
        () => this.copyPreparationBriefFallback(text),
      );
      return;
    }

    this.copyPreparationBriefFallback(text);
  }

  copyTimelineSummary(): void {
    const text = this.timelineSummaryText();
    if (!text) {
      this.toast.info({ title: 'Nothing to copy', message: 'Import a court timeline first.' });
      return;
    }

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => this.toast.success({ title: 'Case history copied', message: 'Plain text is ready to paste into WhatsApp or SMS.' }),
        () => this.copyTextFallback(text, 'Case history copied', 'Plain text is ready to paste into WhatsApp or SMS.'),
      );
      return;
    }

    this.copyTextFallback(text, 'Case history copied', 'Plain text is ready to paste into WhatsApp or SMS.');
  }

  toggleTimelineEvent(event: LegalTimelineEvent): void {
    const key = this.timelineEventKey(event);
    this.expandedTimelineEventIds.update(current => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  toggleTimelineYear(year: string, index: number): void {
    const expanded = this.isTimelineYearExpanded({ year, count: 0, months: [] }, index);
    this.expandedTimelineYears.update(current => {
      const next = new Set(current);
      if (expanded) {
        next.delete(year);
      } else {
        next.add(year);
      }
      return next;
    });
    this.collapsedTimelineYears.update(current => {
      const next = new Set(current);
      if (expanded) {
        next.add(year);
      } else {
        next.delete(year);
      }
      return next;
    });
  }

  prefillHearingOutcome(preset: string): void {
    this.hearingOutcome.set(preset);
  }

  openStandaloneHearingCapture(): void {
    this.resetHearingCapture();
    this.activeTimelineEventId.set(null);
    this.showHearingCapture.set(true);
    this.captureInitialHearingState();
  }

  openAllOrderPdfs(): void {
    const orders = this.courtOrderRecords();
    const openable = orders.filter(o => o.orderUrl);
    const storedOnly = orders.filter(o => !o.orderUrl && o.linkedDocumentId && o.pdfStatus === 'downloaded');

    for (const order of openable) {
      window.open(order.orderUrl, '_blank', 'noopener,noreferrer');
    }

    if (openable.length === 0 && storedOnly.length === 0) {
      this.toast.info({ title: 'No PDFs available', message: 'No downloadable order PDFs found for this matter.' });
    } else if (openable.length === 0 && storedOnly.length > 0) {
      this.scrollToLinkedDocuments();
      this.toast.info({
        title: 'PDFs stored in project',
        message: `${storedOnly.length} order PDF(s) are stored in the matter project. I moved you to the documents section.`,
      });
    } else if (storedOnly.length > 0) {
      this.scrollToLinkedDocuments();
      this.toast.success({
        title: `Opening ${openable.length} PDF(s)`,
        message: `${storedOnly.length} additional PDF(s) are stored in the project documents section.`,
      });
    } else {
      this.toast.success({ title: `Opening ${openable.length} PDF(s)`, message: 'Order PDFs opened in new tabs.' });
    }
  }

  onTimelineDocumentSelect(event: LegalTimelineEvent, rawEvent: Event): void {
    const select = rawEvent.target as HTMLSelectElement | null;
    const documentId = select?.value || '';
    if (!documentId) {
      return;
    }
    const matter = this.matter();
    if (!matter || !event.event_id) {
      this.toast.error({ title: 'Could not link file', message: 'This timeline event is not ready for file linking.' });
      if (select) select.value = '';
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      if (select) select.value = '';
      return;
    }
    if (this.isTimelineDocumentLinked(event, documentId)) {
      this.toast.info({ title: 'File already linked', message: `${this.documentName(documentId)} is already on this hearing.` });
      if (select) select.value = '';
      return;
    }
    const role = this.documentRole(documentId) || 'other';
    this.store.linkTimelineDocument(matter.matter_id, event.event_id, {
      document_id: documentId,
      role,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.linkedDocumentIds.update(current => new Set([...current, documentId]));
        this.documentRoles.update(roles => ({ ...roles, [documentId]: role }));
        this.toast.success({
          title: 'File linked to hearing',
          message: `${this.documentName(documentId)} is now part of this hearing audit trail.`,
        });
        if (select) select.value = '';
      },
      error: () => {
        this.toast.error({ title: 'Could not link file', message: 'Please try again.' });
        if (select) select.value = '';
      },
    });
  }

  unlinkTimelineDocument(event: LegalTimelineEvent, documentId: string): void {
    const matter = this.matter();
    if (!matter || !event.event_id) {
      this.toast.error({ title: 'Could not remove file', message: 'This timeline event is not ready for file changes.' });
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }
    this.store.unlinkTimelineDocument(matter.matter_id, event.event_id, documentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.toast.success({ title: 'File removed from hearing', message: `${this.documentName(documentId)} was removed from this hearing.` });
        },
        error: () => {
          this.toast.error({ title: 'Could not remove file', message: 'Please try again.' });
        },
      });
  }

  obligationAttentionClass(obligation: LegalObligation): string {
    if (this.isOpponentObligation(obligation)) {
      return 'opponent-side';
    }
    if (this.isOverdueOpenObligation(obligation)) {
      return 'confirmed-overdue';
    }
    if (!this.canReviewObligation(obligation)) {
      if (obligation.status === 'dismissed' || obligation.review_status === 'dismissed') {
        return 'dismissed';
      }
      return 'reviewed';
    }
    return 'candidate-normal';
  }

  obligationDueDateClass(obligation: LegalObligation): string {
    if (this.isOverdueOpenObligation(obligation)) {
      return 'text-rose-700';
    }
    if (this.canReviewObligation(obligation)) {
      return 'text-gray-500';
    }
    return 'text-gray-500';
  }

  obligationDueDateLabel(obligation: LegalObligation): string {
    const dateValue = obligation.due_date;
    if (!dateValue) {
      return 'Due date not shown';
    }
    const days = courtDateDeltaDays(dateValue);
    if (days === null) {
      return this.canReviewObligation(obligation) ? `Suggested due date ${dateValue}` : `Due ${dateValue}`;
    }
    const confirmedOpen = this.isOpenConfirmedObligation(obligation);
    const needsReview = this.canReviewObligation(obligation);
    const prefix = confirmedOpen ? 'Due' : needsReview ? 'Suggested due date' : 'Due date';
    if (days < -1) {
      return confirmedOpen ? `Due ${Math.abs(days)} days overdue` : `${prefix} passed ${Math.abs(days)} days ago`;
    }
    if (days === -1) {
      return confirmedOpen ? 'Due yesterday' : `${prefix} was yesterday`;
    }
    if (days === 0) {
      return `${prefix} today`;
    }
    if (days === 1) {
      return `${prefix} tomorrow`;
    }
    if (days <= 7) {
      return `${prefix} in ${days} days`;
    }
    return `${prefix} ${this.formatDate(dateValue)}`;
  }

  obligationHeadline(obligation: LegalObligation): string {
    const action = (obligation.lawyer_action || '').trim();
    const fallback = (obligation.description || '').trim();
    const headline = action || fallback;
    const clipped = headline.length > 120 ? `${headline.slice(0, 117).trim()}...` : headline;
    return this.isOpponentObligation(obligation) ? `Track: ${clipped}` : clipped;
  }

  hasSeparateCourtWording(obligation: LegalObligation): boolean {
    const action = (obligation.lawyer_action || '').trim().toLowerCase();
    const description = (obligation.description || '').trim().toLowerCase();
    return Boolean(action && description && action !== description);
  }

  obligationAdvisoryLine(obligation: LegalObligation): string {
    return [obligation.urgency_reason, obligation.non_compliance_risk]
      .map(value => (value || '').trim())
      .filter(Boolean)
      .join(' ');
  }

  obligationKindLabel(obligation: LegalObligation): string | null {
    const kind = (obligation.obligation_kind || '').toLowerCase();
    if (kind === 'costs_payment') return '₹ Costs';
    if (kind === 'filing') return 'Filing';
    if (kind === 'appearance') return 'Appearance';
    if (kind === 'production') return 'Produce';
    if (kind === 'deposit') return 'Deposit';
    if (kind === 'payment') return 'Payment';
    if (kind === 'compliance') return 'Compliance';
    return null;
  }

  obligationRelevanceLabel(obligation: LegalObligation): string | null {
    const relevance = (obligation.relevance || '').toLowerCase();
    if (relevance === 'our_side') return 'Your side';
    if (relevance === 'opponent_side') return "Opponent's obligation";
    if (relevance === 'both') return 'Both sides';
    return null;
  }

  isOpponentObligation(obligation: LegalObligation): boolean {
    return (obligation.relevance || '').toLowerCase() === 'opponent_side';
  }

  private sortedObligations(obligations: LegalObligation[]): LegalObligation[] {
    return [...obligations].sort((left, right) => {
      const leftScore = this.obligationSortScore(left);
      const rightScore = this.obligationSortScore(right);
      if (leftScore !== rightScore) return leftScore - rightScore;
      const leftDue = left.due_date || '9999-12-31';
      const rightDue = right.due_date || '9999-12-31';
      if (leftDue !== rightDue) return leftDue.localeCompare(rightDue);
      return (left.updated_at || '').localeCompare(right.updated_at || '');
    });
  }

  private obligationSortScore(obligation: LegalObligation): number {
    if (this.isCompletedOrSupersededObligation(obligation)) return 90;
    if (this.isOpponentObligation(obligation)) return 80;
    if (this.isOverdueOpenObligation(obligation)) return 10;
    if (this.isDueWithinDays(obligation, 7) && this.isOpenConfirmedObligation(obligation)) return 20;
    if (this.canReviewObligation(obligation) && obligation.is_obligation !== false) return 30;
    if (this.isOpenConfirmedObligation(obligation) && obligation.due_date) return 40;
    if (this.isOpenConfirmedObligation(obligation)) return 50;
    return 60;
  }

  private isCompletedOrSupersededObligation(obligation: LegalObligation): boolean {
    const lifecycle = (obligation.lifecycle_status || obligation.status || '').toLowerCase();
    return ['completed', 'done', 'superseded'].includes(lifecycle);
  }

  private isDueWithinDays(obligation: LegalObligation, days: number): boolean {
    if (!obligation.due_date) return false;
    const today = this.todayIso();
    const target = new Date(`${obligation.due_date}T00:00:00`).getTime();
    const todayMs = new Date(`${today}T00:00:00`).getTime();
    if (Number.isNaN(target) || Number.isNaN(todayMs)) return false;
    const delta = Math.round((target - todayMs) / 86_400_000);
    return delta >= 0 && delta <= days;
  }

  timelineMonthGroup(events: LegalTimelineEvent[]): TimelineMonthGroup[] {
    const groups: TimelineMonthGroup[] = [];
    const monthMap = new Map<string, LegalTimelineEvent[]>();
    for (const event of events) {
      const date = event.event_date ? new Date(`${event.event_date}T00:00:00`) : null;
      const key = date && !Number.isNaN(date.getTime())
        ? date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
        : 'Unknown';
      if (!monthMap.has(key)) {
        monthMap.set(key, []);
      }
      monthMap.get(key)!.push(event);
    }
    for (const [month, monthEvents] of monthMap) {
      groups.push({ month, events: monthEvents });
    }
    return groups;
  }

  isTimelineYearExpanded(group: TimelineYearGroup, index: number): boolean {
    if (!this.shouldGroupTimelineByYear()) {
      return true;
    }
    if (index === 0 && !this.collapsedTimelineYears().has(group.year)) {
      return true;
    }
    return this.expandedTimelineYears().has(group.year);
  }

  private resetRouteState(): void {
    this.isEditing.set(false);
    this.activeTab.set('overview');
    this.hasExplicitTabSelection.set(false);
    this.hasAppliedMatterDefaultTab.set(false);
    this.showDeleteConfirm.set(false);
    this.showHearingCapture.set(false);
    this.showSourceSnapshot.set(false);
    this.showCourtSyncResult.set(false);
    this.showReadinessDetail.set(false);
    this.uploadContext.set(null);
    this.expandedTimelineEventIds.set(new Set<string>());
    this.expandedTimelineYears.set(new Set<string>());
    this.collapsedTimelineYears.set(new Set<string>());
    this.activeProofObligationId.set(null);
    this.proofDocumentSearch.set('');
    this.proofDraftDocumentIds.set({});
    this.documentSearch.set('');
    this.linkedDocumentIds.set(new Set<string>());
    this.documentRoles.set({});
    this.resetHearingCapture();
    this.store.clearMatterDetail();
  }

  requestDelete(): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }
    this.showDeleteConfirm.set(true);
  }

  cancelDelete(): void {
    this.showDeleteConfirm.set(false);
  }

  confirmDelete(): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }

    this.store.deleteMatter(matter.matter_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.showDeleteConfirm.set(false);
        this.toast.success({ title: 'Matter deleted', message: 'The matter and linked project data were removed.' });
        void this.router.navigate(['/my/business/vertical/legal/matters']);
      },
      error: () => {
        this.toast.error({ title: 'Could not delete matter', message: 'Please try again.' });
      },
    });
  }

  acceptObligation(obligation: LegalObligation): void {
    this.reviewObligation(obligation, 'accept');
  }

  dismissObligation(obligation: LegalObligation): void {
    this.reviewObligation(obligation, 'dismiss');
  }

  restoreObligation(obligation: LegalObligation): void {
    const matter = this.matter();
    if (!matter || !obligation.action_id) {
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }
    this.store.restoreObligation(matter.matter_id, obligation.action_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.success({
          title: 'Obligation restored',
          message: 'The candidate is back in the review list.',
        });
      },
      error: () => {
        this.toast.error({ title: 'Could not restore obligation', message: 'Please try again.' });
      },
    });
  }

  reviewObligationSources(forceRerun = false): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }

    this.setObligationFilter('needs_review');
    this.store.requestObligationReview(matter.matter_id, {
      force_rerun: forceRerun,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: run => {
        const status = (run.status || '').toLowerCase();
        if (status === 'failed') {
          this.toast.warning({
            title: 'Source review did not finish',
            message: this.safeProductMessage(
              run.message,
              'No candidates were saved. Try again after matter sources are ready.'
            ),
          });
          return;
        }
        this.activeTab.set('obligations');
        if (['pending', 'queued', 'started'].includes(status)) {
          this.toast.info({
            title: 'Source review started',
            message: 'Candidates will appear here when the review finishes.',
          });
          return;
        }
        const changed = (run.candidates_created || 0) + (run.candidates_updated || 0);
        const linked = run.candidates_linked_to_existing || 0;
        const message = changed > 0
          ? `${changed} candidate${changed === 1 ? '' : 's'} added or refreshed. ${linked > 0 ? linked + ' existing item(s) also matched.' : 'Review the source labels before confirming.'}`
          : 'No new obligation candidates were found in the checked sources.';
        if (status === 'partial') {
          this.toast.info({ title: 'Source review complete', message });
          return;
        }
        this.toast.success({ title: 'Source review complete', message });
      },
      error: error => {
        this.toast.error({
          title: 'Could not review sources',
          message: this.apiErrorMessage(error, 'Please try again after the matter sources are ready.'),
        });
      },
    });
  }

  setObligationFilter(filter: ObligationFilter): void {
    this.obligationFilter.set(filter);
    this.visibleObligationLimit.set(50);
  }

  showMoreVisibleObligations(): void {
    this.visibleObligationLimit.update(limit => limit + 50);
  }

  loadMoreObligations(): void {
    const matter = this.matter();
    if (!matter || !this.canLoadMoreObligations() || this.isLoadingMoreObligations()) {
      return;
    }
    this.store.loadMoreObligations(matter.matter_id);
  }

  private apiErrorMessage(error: unknown, fallback: string): string {
    let candidate: string | null = null;
    if (error instanceof HttpErrorResponse) {
      candidate = this.errorBodyMessage(error.error) || error.statusText || null;
    }
    if (!candidate || candidate === 'Unknown Error' || this.looksInternalDiagnostic(candidate)) {
      return fallback;
    }
    return candidate;
  }

  private errorBodyMessage(body: unknown): string | null {
    if (typeof body === 'string') {
      return body;
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return null;
    }
    const record = body as Record<string, unknown>;
    const direct = this.asString(record['message']);
    if (direct) {
      return direct;
    }
    return this.errorBodyMessage(record['detail']) || this.errorBodyMessage(record['error']);
  }

  private looksInternalDiagnostic(value: string): boolean {
    return /(adapter|arn:|bedrock|business service|ce response|connection string|context engine|exception|file processing|invalid json|lambda|llm|malformed|mcp|mongo|openai|parser|redis|schema repair|sqs|stack trace|structured extraction|template output|tool output|traceback)/i
      .test(value);
  }

  private safeProductMessage(value: string | null | undefined, fallback: string): string {
    const candidate = (value || '').trim();
    if (!candidate || this.looksInternalDiagnostic(candidate)) {
      return fallback;
    }
    return candidate;
  }

  private obligationReviewStatus(): string {
    return (this.lastObligationReviewRun()?.status || '').toLowerCase();
  }

  private obligationReviewCandidateSummary(run: LegalObligationReviewRun): string {
    const changed = (run.candidates_created || 0) + (run.candidates_updated || 0);
    const linked = run.candidates_linked_to_existing || 0;
    const leftOut = (run.candidates_downgraded || 0) + (run.candidates_rejected || 0);
    const parts: string[] = [];
    if (changed > 0) {
      parts.push(`${changed} added or refreshed`);
    }
    if (linked > 0) {
      parts.push(`${linked} matched existing`);
    }
    if (leftOut > 0) {
      parts.push(`${leftOut} held back as uncertain`);
    }
    if (parts.length > 0) {
      return parts.join(' · ');
    }
    if ((run.candidates_produced || 0) > 0) {
      return `${run.candidates_produced} source suggestion${run.candidates_produced === 1 ? '' : 's'} checked`;
    }
    return '';
  }

  private extractionCoverageLabel(run: { source_coverage?: Record<string, unknown> | null }): string {
    const coverage = run.source_coverage;
    if (!coverage) {
      return '';
    }
    const estimate = Number(coverage['coverage_estimate']);
    if (Number.isFinite(estimate)) {
      return `${Math.round(Math.max(0, Math.min(1, estimate)) * 100)}% source coverage.`;
    }
    const analyzed = Number(coverage['pages_analyzed']);
    const total = Number(coverage['pages_total']);
    if (Number.isFinite(analyzed) && Number.isFinite(total) && total > 0) {
      return `${analyzed} of ${total} pages analyzed.`;
    }
    return '';
  }

  startEditObligation(obligation: LegalObligation): void {
    if (!obligation.action_id) {
      return;
    }
    this.editingObligationId.set(obligation.action_id);
    this.obligationEditDescription.set(obligation.description || '');
  }

  cancelEditObligation(): void {
    this.editingObligationId.set(null);
    this.obligationEditDescription.set('');
  }

  saveEditedObligation(obligation: LegalObligation): void {
    const description = this.obligationEditDescription().trim();
    if (!description) {
      this.toast.error({ title: 'Obligation text required', message: 'Add the corrected obligation before saving.' });
      return;
    }
    this.reviewObligation(obligation, 'edited', { description });
  }

  canReviewObligation(obligation: LegalObligation): boolean {
    const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
    return ['', 'needs_review', 'unreviewed', 'cannot_determine'].includes(reviewStatus);
  }

  private isCannotDetermineObligation(obligation: LegalObligation): boolean {
    const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
    const confidence = (obligation.confidence_label || '').toLowerCase();
    return reviewStatus === 'cannot_determine' || confidence === 'cannot_determine' || obligation.is_obligation === null;
  }

  private isOpenConfirmedObligation(obligation: LegalObligation): boolean {
    const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
    const lifecycleStatus = (obligation.lifecycle_status || 'open').toLowerCase();
    return ['verified', 'edited', 'accepted'].includes(reviewStatus)
      && ['open', 'in_progress'].includes(lifecycleStatus);
  }

  private isDueSoonObligation(obligation: LegalObligation): boolean {
    return this.isOpenConfirmedObligation(obligation)
      && (this.isOverdueOpenObligation(obligation) || this.isDueWithinDays(obligation, 14));
  }

  private isOverdueOpenObligation(obligation: LegalObligation): boolean {
    if (!this.isOpenConfirmedObligation(obligation) || !obligation.due_date) {
      return false;
    }
    return obligation.due_date < this.todayIso();
  }

  private reviewObligation(
    obligation: LegalObligation,
    decision: 'accept' | 'dismiss' | 'edited',
    extra: { description?: string } = {}
  ): void {
    const matter = this.matter();
    if (!matter || !obligation.action_id) {
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }

    this.store.reviewObligation(matter.matter_id, obligation.action_id, decision, extra).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.cancelEditObligation();
        const remaining = this.unreviewedObligationCount() - 1;
        this.toast.success({
          title: decision === 'dismiss' ? 'Marked not applicable' : 'Obligation confirmed',
          message: decision !== 'dismiss'
            ? `Obligation confirmed. ${remaining > 0 ? remaining + ' remaining to review.' : 'All reviewed.'}`
            : 'Marked not applicable.',
        });
      },
      error: () => {
        this.toast.error({ title: 'Could not update review', message: 'Please try again.' });
      },
    });
  }

  toggleObligationProofDocument(obligation: LegalObligation, documentId: string, checked: boolean): void {
    const key = this.obligationKey(obligation);
    const current = new Set(this.effectiveProofDocumentIds(obligation));
    if (checked) {
      current.add(documentId);
    } else {
      current.delete(documentId);
    }
    this.proofDraftDocumentIds.update(drafts => ({
      ...drafts,
      [key]: Array.from(current).sort(),
    }));
  }

  saveObligationProofDocuments(obligation: LegalObligation): void {
    const matter = this.matter();
    if (!matter || !obligation.action_id) {
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }
    const proofDocumentIds = this.effectiveProofDocumentIds(obligation);
    this.store.linkObligationProofDocuments(
      matter.matter_id,
      obligation.action_id,
      proofDocumentIds
    ).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        const key = this.obligationKey(obligation);
        this.proofDraftDocumentIds.update(drafts => {
          const next = { ...drafts };
          delete next[key];
          return next;
        });
        this.activeProofObligationId.set(null);
        this.proofDocumentSearch.set('');
        this.toast.success({ title: 'Proof links updated', message: 'The obligation proof set was saved.' });
      },
      error: () => {
        this.toast.error({ title: 'Could not save proof', message: 'Proof documents must stay linked to this matter.' });
      },
    });
  }

  onObligationProofToggle(obligation: LegalObligation, documentId: string, event: Event): void {
    const target = event.target instanceof HTMLInputElement ? event.target : null;
    this.toggleObligationProofDocument(obligation, documentId, target?.checked ?? false);
  }

  isProofLinked(obligation: LegalObligation, documentId: string): boolean {
    return this.effectiveProofDocumentIds(obligation).includes(documentId);
  }

  toggleProofPicker(obligation: LegalObligation): void {
    const key = this.obligationKey(obligation);
    if (this.activeProofObligationId() === key) {
      this.closeProofPicker();
      return;
    }
    const activeKey = this.activeProofObligationId();
    this.activeProofObligationId.set(key);
    this.proofDocumentSearch.set('');
    this.proofDraftDocumentIds.update(drafts => {
      const next = { ...drafts };
      if (activeKey && activeKey !== key) {
        delete next[activeKey];
      }
      next[key] = [...(obligation.proof_document_ids ?? [])].sort();
      return next;
    });
  }

  isProofPickerOpen(obligation: LegalObligation): boolean {
    return this.activeProofObligationId() === this.obligationKey(obligation);
  }

  closeProofPicker(): void {
    const activeKey = this.activeProofObligationId();
    if (activeKey) {
      this.proofDraftDocumentIds.update(drafts => {
        const next = { ...drafts };
        delete next[activeKey];
        return next;
      });
    }
    this.activeProofObligationId.set(null);
    this.proofDocumentSearch.set('');
  }

  proofActionLabel(obligation: LegalObligation): string {
    return (obligation.proof_document_ids ?? []).length ? 'Change proof' : 'Link proof';
  }

  proofStatusLine(obligation: LegalObligation): string {
    const proofIds = this.effectiveProofDocumentIds(obligation);
    if (!proofIds.length) {
      return 'No proof linked';
    }
    if (proofIds.length === 1) {
      return `Proof linked: ${this.documentName(proofIds[0])}`;
    }
    return `${proofIds.length} proof documents linked`;
  }

  proofSubline(obligation: LegalObligation): string {
    if (this.proofHasUnsavedChanges(obligation)) {
      return 'Unsaved proof selection. Save when the selected documents are correct.';
    }
    const proofIds = obligation.proof_document_ids ?? [];
    if (!proofIds.length) {
      return 'Attach filing copies, receipts, acknowledgements, or other compliance proof when available.';
    }
    return this.obligationProofStatusHint(obligation);
  }

  proofLinkedDocuments(obligation: LegalObligation): MatterDocument[] {
    return this.effectiveProofDocumentIds(obligation).map(documentId => ({
      id: documentId,
      name: this.documentName(documentId),
      projectId: '',
      projectName: '',
      status: this.documents().find(document => document.id === documentId)?.status || '',
      uploadedAt: '',
    }));
  }

  filteredProofDocuments(obligation: LegalObligation): MatterDocument[] {
    const query = this.proofDocumentSearch().trim().toLowerCase();
    const linkedIds = new Set(this.effectiveProofDocumentIds(obligation));
    const roleRank = this.proofDocumentRoleRank(obligation);
    return [...this.linkedDocuments()]
      .filter(document => {
        if (!query) {
          return true;
        }
        return document.name.toLowerCase().includes(query)
          || this.documentRoleLabel(this.documentRole(document.id)).toLowerCase().includes(query);
      })
      .sort((left, right) => {
        const leftLinked = linkedIds.has(left.id) ? 0 : 1;
        const rightLinked = linkedIds.has(right.id) ? 0 : 1;
        if (leftLinked !== rightLinked) return leftLinked - rightLinked;
        const leftRoleRank = roleRank[this.documentRole(left.id)] ?? 50;
        const rightRoleRank = roleRank[this.documentRole(right.id)] ?? 50;
        if (leftRoleRank !== rightRoleRank) return leftRoleRank - rightRoleRank;
        return left.name.localeCompare(right.name);
      });
  }

  proofPickerEmptyMessage(): string {
    if (!this.linkedDocuments().length) {
      return 'Link matter documents in Overview before attaching proof.';
    }
    return 'No linked documents match this search.';
  }

  proofHasUnsavedChanges(obligation: LegalObligation): boolean {
    if (!this.isProofPickerOpen(obligation)) {
      return false;
    }
    const original = [...(obligation.proof_document_ids ?? [])].sort().join('|');
    const current = this.effectiveProofDocumentIds(obligation).join('|');
    return original !== current;
  }

  private effectiveProofDocumentIds(obligation: LegalObligation): string[] {
    const key = this.obligationKey(obligation);
    const draft = this.activeProofObligationId() === key ? this.proofDraftDocumentIds()[key] : undefined;
    return [...(draft ?? obligation.proof_document_ids ?? [])].sort();
  }

  private obligationKey(obligation: LegalObligation): string {
    return obligation.action_id || obligation.description;
  }

  private proofDocumentRoleRank(obligation: LegalObligation): Record<LegalMatterDocumentRole, number> {
    const text = [
      obligation.obligation_kind,
      obligation.action_type,
      obligation.lawyer_action,
      obligation.description,
      obligation.proof_required,
    ].filter(Boolean).join(' ').toLowerCase();

    if (/cost|payment|deposit|fee|receipt/.test(text)) {
      return { evidence: 0, correspondence: 1, pleading: 2, other: 3, order: 4, note: 5 };
    }
    if (/file|filing|reply|written statement|ws|affidavit|application|compliance|produce|production/.test(text)) {
      return { pleading: 0, evidence: 1, correspondence: 2, note: 3, order: 4, other: 5 };
    }
    return { pleading: 0, evidence: 1, correspondence: 2, order: 3, note: 4, other: 5 };
  }

  submitHearingOutcome(): void {
    const matter = this.matter();
    if (!matter || !this.canSaveHearingOutcome()) {
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }
    const isAnnotatingExistingEvent = Boolean(this.activeTimelineEventId());
    this.store.logHearingOutcome(matter.matter_id, {
      event_id: this.activeTimelineEventId(),
      client_request_id: isAnnotatingExistingEvent ? null : this.hearingClientRequestId(),
      hearing_date: this.hearingDate(),
      outcome: this.hearingOutcome().trim(),
      next_date: this.hearingNextDate().trim() || null,
      directions: this.directionLines(),
      document_ids: Array.from(this.hearingDocumentIds()),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        this.hydrateDocumentLinks(result.matter);
        this.closeHearingCapture(true);
        this.activeTab.set('timeline');
        this.toast.success({
          title: isAnnotatingExistingEvent ? 'Hearing note updated' : 'Hearing captured',
          message: `${result.obligation_candidates.length} follow-up direction(s) added for review.`,
        });
      },
      error: () => {
        this.toast.error({ title: 'Could not log hearing', message: 'Please check the hearing details and try again.' });
      },
    });
  }

  documentRole(documentId: string): LegalMatterDocumentRole {
    return this.documentRoles()[documentId] ?? 'other';
  }

  documentRoleLabel(role: LegalMatterDocumentRole | string | null | undefined): string {
    return labelForOption(DOCUMENT_ROLE_OPTIONS, role ?? 'other') || 'Other';
  }

  matterTypeLabel(matter: LegalMatter): string {
    return labelForOption(MATTER_TYPE_OPTIONS, matter.matter_type);
  }

  statusLabel(matter: LegalMatter): string {
    if (this.isPlanLockedMatter(matter)) {
      return 'Locked by plan';
    }
    const lifecycle = matter.case_lifecycle;
    if (lifecycle?.state && lifecycle.state !== 'active') return this.lifecycleHeadline(lifecycle);
    return labelForOption(MATTER_STATUS_OPTIONS, matter.status);
  }

  isPlanLockedMatter(matter: LegalMatter | null | undefined): boolean {
    return matter?.status === 'inactive_over_limit';
  }

  private blockPlanLockedMatter(matter: LegalMatter | null | undefined): boolean {
    if (!this.isPlanLockedMatter(matter)) {
      return false;
    }
    this.toast.warning({
      title: 'Matter locked by plan',
      message: 'Upgrade or delete matters to work on this record again.',
    });
    return true;
  }

  lifecycleHeadline(lifecycle: LegalMatter['case_lifecycle']): string {
    if (!lifecycle) return 'Disposed';
    const labels: Record<string, string> = {
      default_dismissal: 'Dismissed for default',
      merits_dismissal: 'Dismissed',
      decreed: 'Decree passed',
      allowed: 'Allowed',
      withdrawn: 'Withdrawn',
      compromised: 'Compromised',
      abated: 'Abated',
      transferred: 'Transferred',
      rejected: 'Rejected',
      infructuous: 'Infructuous',
      acquitted: 'Acquitted',
      convicted: 'Convicted',
      discharged: 'Discharged',
      other: 'Disposed',
    };
    if (lifecycle.disposition_kind) {
      return labels[lifecycle.disposition_kind] || 'Disposed';
    }
    if (lifecycle.state === 'abated') return 'Abated';
    if (lifecycle.state === 'transferred') return 'Transferred';
    return lifecycle.state === 'disposed' ? 'Disposed' : this.titleCase(lifecycle.state);
  }

  lifecycleDetail(lifecycle: LegalMatter['case_lifecycle']): string {
    if (!lifecycle) return 'Review post-disposal steps before closing.';
    const parts = [];
    if (lifecycle.event_date) {
      parts.push(`Disposed on ${this.formatDate(lifecycle.event_date)}`);
    }
    if (lifecycle.deadline_status === 'expired' && lifecycle.deadline_date) {
      parts.push(`Restoration window passed on ${this.formatDate(lifecycle.deadline_date)}`);
    } else if (lifecycle.deadline_status === 'upcoming' && lifecycle.deadline_date) {
      parts.push(`Restoration check by ${this.formatDate(lifecycle.deadline_date)}`);
    }
    parts.push(lifecycle.next_action);
    return parts.join('. ');
  }

  courtTypeLabel(matter: LegalMatter): string {
    return labelForOption(COURT_TYPE_OPTIONS, matter.court_type);
  }

  clientRoleLabel(matter: LegalMatter): string {
    return labelForOption(CLIENT_ROLE_OPTIONS, matter.client_role);
  }

  representationSubLabel(matter: LegalMatter): string {
    const roleLabel = this.clientRoleLabel(matter);
    if (matter.representation_context?.status === 'needs_review') {
      return `${roleLabel} · representation needs review`;
    }
    return roleLabel;
  }

  private representedPartyLabel(matter: LegalMatter): string {
    const representedNames = this.uniqueStrings(
      (matter.representation_context?.represented_parties ?? [])
        .map(party => party.name)
        .filter(name => name && !this.isProviderPlaceholderValue(name))
    );
    if (!representedNames.length) {
      return matter.client_name || '-';
    }
    const visibleNames = representedNames.slice(0, 3).join(', ');
    const hiddenCount = representedNames.length - 3;
    return hiddenCount > 0 ? `${visibleNames} +${hiddenCount} more` : visibleNames;
  }

  private diaryItem(label: string, value: string | null | undefined, hint = ''): CaseDiaryItem {
    return {
      label,
      value: value && value !== '-' ? value : '-',
      hint,
    };
  }

  private caseDiaryCourtDateItem(matter: LegalMatter): CaseDiaryItem | null {
    const display = buildLegalCourtDateDisplay(matter);
    if (!display.date) {
      return null;
    }
    const staleHint = display.listedDeltaDays !== null && display.listedDeltaDays < 0
      ? 'Already passed; verify latest cause list or registry update.'
      : '';
    return this.diaryItem(
      display.label,
      this.formatDate(display.date),
      staleHint,
    );
  }

  private judgeBenchLabel(matter: LegalMatter): string {
    return this.listOrDash(matter.judges);
  }

  private caseTypeTopLineLabel(matter: LegalMatter): string {
    return matter.case_type_full || matter.case_type || '-';
  }

  private listOrDash(values: string[] | null | undefined): string {
    const filtered = (values ?? [])
      .map(value => value.trim())
      .filter(value => value && !this.isProviderPlaceholderValue(value));
    return filtered.length ? filtered.slice(0, 3).join(', ') : '-';
  }

  private isProviderPlaceholderValue(value: string): boolean {
    const normalized = value.trim().toUpperCase().replace(/_/g, ' ');
    if (!normalized || !/[A-Z0-9]/.test(normalized)) {
      return true;
    }
    const compact = normalized.replace(/[^A-Z0-9]/g, '');
    return [
      'NA',
      'NIL',
      'NONE',
      'NULL',
      'UNKNOWN',
      'NOTAVAILABLE',
      'NOTAPPLICABLE',
      'NOTKNOWN',
      'UNAVAILABLE',
    ].includes(compact);
  }

  private hearingCountLabel(_matter: LegalMatter): string {
    return this.countLabel(this.timeline().length, 'hearing') || '-';
  }

  private orderCountDisplayLabel(_matter: LegalMatter): string {
    const count = this.courtOrderRecords().length;
    return this.countLabel(count, 'order') || '-';
  }

  private recordPreview(record: Record<string, unknown>): string {
    const keys = [
      'ia_number',
      'particular',
      'title',
      'case_number',
      'court_name',
      'process_date',
      'filing_date',
      'decision_date',
      'status',
      'outcome',
      'remark',
      'source_text',
    ];
    return keys
      .map(key => this.asString(record[key]))
      .filter(Boolean)
      .slice(0, 3)
      .join(' · ');
  }

  providerFreshnessLabel(matter: LegalMatter): string {
    if (matter.provider_data_modified_at) {
      return this.formatDateTime(matter.provider_data_modified_at);
    }
    return this.formatDateTime(matter.last_synced_at);
  }

  formatDate(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return '-';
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

  matterLimitationLabel(matter: LegalMatter): string {
    return matter.limitation_date ? this.formatDate(matter.limitation_date) : 'Not set';
  }

  nextDateSourceLabel(source: string | null | undefined): string {
    const normalized = (source || '').toLowerCase();
    if (!normalized) {
      return '';
    }
    if (normalized.includes('post_hearing') || normalized.includes('hearing_note')) {
      return 'hearing note';
    }
    if (normalized.includes('manual') || normalized.includes('user')) {
      return 'your entry';
    }
    if (normalized.includes('ecourts') || normalized.includes('provider')) {
      return 'eCourts source';
    }
    return 'source recorded';
  }

  formatDateTime(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return '-';
    }
    try {
      const dateMs = this.parseBackendDateTimeMs(dateValue);
      if (Number.isNaN(dateMs)) {
        return dateValue;
      }
      return new Date(dateMs).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateValue;
    }
  }

  courtSyncLabel(matter: LegalMatter): string {
    if (matter.sync_status === 'refresh_requested') {
      return 'Queued with eCourts';
    }
    if ((matter.unreviewed_change_signal_count || 0) > 0) {
      return 'Court updates found';
    }
    if (matter.sync_status === 'provider_unavailable') {
      return 'Court check unavailable';
    }
    if (this.hasSyncFailure(matter)) {
      return 'Last check failed';
    }
    if (!matter.last_synced_at) {
      return 'Never refreshed';
    }
    const ageDays = this.syncAgeDays(matter);
    if (!Number.isFinite(ageDays)) {
      return 'Check date unknown';
    }
    if (ageDays === 0) {
      return 'Checked today';
    }
    if (ageDays === 1) {
      return 'Checked yesterday';
    }
    return `Checked ${ageDays} days ago`;
  }

  courtSyncDetail(matter: LegalMatter): string {
    if (matter.sync_status === 'refresh_requested') {
      return 'The provider accepted the refresh. Saved court facts stay visible until a fresh record is verified.';
    }
    if ((matter.unreviewed_change_signal_count || 0) > 0) {
      return 'Checked eCourts changes are waiting for review.';
    }
    if (matter.sync_status === 'provider_unavailable') {
      return 'eCourts did not return a fresh record on the latest attempt. Saved court facts are still shown.';
    }
    if (this.hasSyncFailure(matter)) {
      return 'The latest court check did not complete. Try sync again.';
    }
    if (!matter.last_synced_at) {
      return 'Run a court check before hearing preparation.';
    }
    const ageDays = this.syncAgeDays(matter);
    if (!Number.isFinite(ageDays)) {
      return 'Refresh court data for the latest preparation view.';
    }
    if (ageDays >= 7) {
      return 'Refresh court data for hearing preparation.';
    }
    if (ageDays >= 3) {
      return 'Court data is aging. Refresh if a hearing is close.';
    }
    return 'Court data was checked recently. Refresh if facts may have changed.';
  }

  private buildCourtSyncStatusCard(matter: LegalMatter): CourtSyncStatusCard {
    const actionReason = this.courtSyncActionDisabledReason(matter);
    const actionDisabled = Boolean(actionReason);
    const pendingAt = this.formatDateTime(matter.last_sync_failed_at || matter.updated_at);
    const lastConfirmed = this.lastConfirmedCourtSyncLabel(matter);

    if (matter.sync_status === 'refresh_requested') {
      return {
        toneClass: 'border-sky-200 bg-sky-50 text-sky-950',
        icon: 'clock-3',
        label: this.courtSyncLabel(matter),
        detail: this.courtSyncDetail(matter),
        meta: `Requested ${pendingAt}. Provider checks can take a few minutes. Last confirmed: ${lastConfirmed}.`,
        actionLabel: 'Check status',
        actionIcon: 'scan-search',
        actionKind: 'sync',
        actionDisabled,
        actionReason,
      };
    }

    if ((matter.unreviewed_change_signal_count || 0) > 0) {
      return {
        toneClass: 'border-amber-200 bg-amber-50 text-amber-950',
        icon: 'scan-search',
        label: this.courtSyncLabel(matter),
        detail: this.courtSyncDetail(matter),
        meta: this.countLabel(matter.unreviewed_change_signal_count, 'court update') || 'Court updates pending.',
        actionLabel: 'Review updates',
        actionIcon: 'scan-search',
        actionKind: 'review',
        actionDisabled: this.isPlanLockedMatter(matter),
        actionReason: this.isPlanLockedMatter(matter) ? 'Matter locked by current plan.' : null,
      };
    }

    if (matter.sync_status === 'provider_unavailable') {
      return {
        toneClass: 'border-amber-200 bg-amber-50 text-amber-950',
        icon: 'circle-alert',
        label: this.courtSyncLabel(matter),
        detail: this.courtSyncDetail(matter),
        meta: `Last attempt: ${this.formatDateTime(matter.last_sync_failed_at || matter.updated_at)}. Last confirmed: ${lastConfirmed}.`,
        actionLabel: 'Try again',
        actionIcon: 'refresh-cw',
        actionKind: 'sync',
        actionDisabled,
        actionReason,
      };
    }

    if (this.hasSyncFailure(matter)) {
      return {
        toneClass: 'border-rose-200 bg-rose-50 text-rose-950',
        icon: 'circle-alert',
        label: this.courtSyncLabel(matter),
        detail: this.courtSyncDetail(matter),
        meta: `Last attempt: ${this.formatDateTime(matter.last_sync_failed_at || matter.updated_at)}. Last confirmed: ${lastConfirmed}.`,
        actionLabel: 'Retry sync',
        actionIcon: 'refresh-cw',
        actionKind: 'sync',
        actionDisabled,
        actionReason,
      };
    }

    if (!matter.cnr_number) {
      return {
        toneClass: 'border-slate-200 bg-slate-50 text-slate-800',
        icon: 'circle-alert',
        label: this.courtSyncLabel(matter),
        detail: this.courtSyncDetail(matter),
        meta: 'A CNR is required before court data can be checked.',
        actionLabel: 'Sync eCourts',
        actionIcon: 'refresh-cw',
        actionKind: 'sync',
        actionDisabled,
        actionReason,
      };
    }

    const ageDays = this.syncAgeDays(matter);
    if (!matter.last_synced_at || !Number.isFinite(ageDays)) {
      return {
        toneClass: 'border-slate-200 bg-slate-50 text-slate-800',
        icon: 'refresh-cw',
        label: this.courtSyncLabel(matter),
        detail: this.courtSyncDetail(matter),
        meta: 'No confirmed court check has been recorded for this matter.',
        actionLabel: 'Sync eCourts',
        actionIcon: 'refresh-cw',
        actionKind: 'sync',
        actionDisabled,
        actionReason,
      };
    }

    const stale = ageDays >= 3;
    return {
      toneClass: stale
        ? 'border-slate-200 bg-slate-50 text-slate-900'
        : 'border-emerald-200 bg-emerald-50 text-emerald-950',
      icon: stale ? 'refresh-cw' : 'shield-check',
      label: this.courtSyncLabel(matter),
      detail: this.courtSyncDetail(matter),
      meta: `Last confirmed: ${lastConfirmed}.`,
      actionLabel: 'Sync eCourts',
      actionIcon: 'refresh-cw',
      actionKind: 'sync',
      actionDisabled,
      actionReason,
    };
  }

  private courtSyncActionDisabledReason(matter: LegalMatter): string | null {
    if (this.isPlanLockedMatter(matter)) {
      return 'Matter locked by current plan.';
    }
    if (this.isCheckingUpdates()) {
      return matter.sync_status === 'refresh_requested' ? 'Checking queued refresh.' : 'Checking court record.';
    }
    if (!matter.cnr_number) {
      return 'Add a CNR before syncing court data.';
    }
    return null;
  }

  private lastConfirmedCourtSyncLabel(matter: LegalMatter): string {
    if (!matter.last_synced_at) {
      return 'not yet confirmed';
    }
    return this.formatDateTime(matter.last_synced_at);
  }

  readinessGeneratedLabel(packet: LegalReadinessPacket): string {
    return [
      this.formatDateTime(packet.generated_at),
      this.orderCountLabel(this.readyOrderDocumentCount()),
      `${this.timeline().length} court events`,
    ].filter(Boolean).join(' · ');
  }

  private readinessNoticeMessage(warning: string): string {
    const raw = String(warning || '').trim();
    const lower = raw.toLowerCase();
    if (!raw) {
      return '';
    }
    if (/(adapter|bedrock|business service|ce response|context engine|exception|file processing|invalid json|json|lambda|llm|malformed|mcp|mongo|openai|parser|redis|schema repair|sqs|stack trace|structured extraction|template output|tool output|traceback)/i.test(raw)) {
      return '';
    }
    if (lower.includes('ai enhancement') || lower.includes('ai readiness') || lower.includes('readiness augmentation')) {
      return 'Preparation detail is limited. The court-record checklist is still available.';
    }
    if (lower.includes('ai-suggested')) {
      return 'Suggested obligations need lawyer review.';
    }
    if (lower.startsWith('staleness:')) {
      return `Review freshness: ${raw.replace(/^staleness:/i, '').trim()}`;
    }
    if (lower.includes('candidate lacks enough certainty') || lower.includes('source evidence')) {
      return 'One preparation item needs your review.';
    }
    const aiReviewMatch = raw.match(/(\d+)\s+rejected\s+and\s+(\d+)\s+downgraded/i);
    if (aiReviewMatch) {
      const rejected = Number(aiReviewMatch[1]);
      const downgraded = Number(aiReviewMatch[2]);
      if (rejected || downgraded) {
        const reviewCopy = `${downgraded} preparation item${downgraded === 1 ? '' : 's'} ${downgraded === 1 ? 'needs' : 'need'} review`;
        return `${reviewCopy}; ${rejected} could not be used.`;
      }
    }
    return this.toShortSentence(raw);
  }

  humanSourceRef(sourceRef: string | null | undefined): string {
    const label = legalSourceDisplayLabel(sourceRef, 'Linked source').label;
    const timelineMatch = String(sourceRef || '').trim().match(/business_on_date:(\d{4}-\d{2}-\d{2})/);
    return timelineMatch ? `Court timeline, ${this.formatDate(timelineMatch[1])}` : label;
  }

  private briefSectionText(section: LegalReadinessSection | null, fallback: string): string {
    const content = String(section?.content || '').trim();
    if (content) {
      return content;
    }
    const firstItem = section?.items?.map(item => this.briefItemValue(item)).find(Boolean);
    return firstItem || fallback;
  }

  private briefItemValue(item: Record<string, unknown>): string {
    const record = this.asRecord(item);
    const value = this.asString(record['value'])
      || this.asString(record['description'])
      || this.asString(record['message'])
      || this.asString(record['hearing_note'])
      || this.asString(record['title'])
      || '';
    return value.trim();
  }

  private briefMissingItems(section: LegalReadinessSection | null, warnings: string[]): string[] {
    const fromSection = (section?.items ?? [])
      .map(item => this.briefItemValue(item))
      .filter(Boolean)
      .map(item => this.toShortSentence(item));
    const fromWarnings = warnings
      .filter(warning => /missing|not found|no next|not linked|not uploaded|not checked|processing/i.test(warning))
      .map(warning => this.toShortSentence(warning));
    return this.uniqueStrings([...fromSection, ...fromWarnings]);
  }

  private briefActionItems(section: LegalReadinessSection | null, missing: string[], warnings: string[]): string[] {
    const text = `${section?.content || ''} ${missing.join(' ')} ${warnings.join(' ')}`.toLowerCase();
    const actions: string[] = [];
    const hasMissingOrderPdfWarning = warnings.some(warning => /no court order pdf|order pdf.*not linked|order pdf.*not uploaded/i.test(warning));
    const lifecycle = this.caseLifecycle();
    if (this.hasTerminalLifecycle()) {
      const nextAction = lifecycle?.next_action;
      if (nextAction) {
        actions.push(nextAction);
      }
    } else if (lifecycle?.state === 'active' && lifecycle.urgency !== 'normal' && lifecycle.next_action) {
      actions.push(lifecycle.next_action);
    } else if (/no next|next hearing|next listing|not scheduled/.test(text)) {
      actions.push('Confirm whether any next listing was obtained.');
    }
    if (/restoration|recall|dismissed for default|default/.test(text)) {
      actions.push('Verify whether restoration or recall steps exist.');
    }
    if (/proof|filing|compliance|not linked/.test(text)) {
      actions.push('Link proof document if steps were taken.');
    }
    if (hasMissingOrderPdfWarning) {
      actions.push('Upload or link the latest court order PDF.');
    }
    if (/stale|not checked|court data/.test(text)) {
      actions.push('Sync eCourts for the latest preparation view.');
    }
    return this.uniqueStrings(actions);
  }

  private actionablePreparationWarnings(packet: LegalReadinessPacket): string[] {
    const matter = this.matter();
    const warnings: PreparationWarning[] = [];
    const addWarning = (text: string, priority: number): void => {
      warnings.push({ text, priority });
    };
    if (this.packetNeedsRegeneration()) {
      addWarning('New checked material is available for this preparation note.', 0);
    }
    if (matter && this.hasSyncFailure(matter)) {
      addWarning('Last eCourts check failed. Retry sync.', 2);
    }
    const days = this.daysUntilNextDate();
    if (!this.hasTerminalLifecycle() && days !== null && days < -180) {
      addWarning('Last known listed date is over 6 months old in the checked court record.', 2);
    }
    if (!this.hasTerminalLifecycle() && !matter?.next_date) {
      addWarning('No next listed date found in court record.', 4);
    }
    if (matter && !this.hasSyncFailure(matter) && this.syncAgeDays(matter) >= 7) {
      addWarning(`Court data has not been checked in ${this.syncAgeDays(matter)} days.`, 5);
    }
    if (this.linkedOrderDocumentCount() === 0) {
      addWarning('No court order PDF is linked for preparation.', 6);
    } else if (this.readyOrderDocumentCount() < this.linkedOrderDocumentCount()) {
      addWarning('Some linked order text is still being prepared.', 4);
    }

    if (packet.degradation_level === 'full') {
      addWarning('Preparation detail is limited. The court-record checklist is still available.', 7);
    }
    return this.uniqueStrings(
      warnings
        .sort((left, right) => left.priority - right.priority)
        .map(warning => warning.text)
    );
  }

  private preparationSourceLine(packet: LegalReadinessPacket): string {
    const sources: string[] = [];
    if (this.readyOrderDocumentCount() > 0) {
      sources.push(`${this.readyOrderDocumentCount()} order PDF${this.readyOrderDocumentCount() === 1 ? '' : 's'}`);
    }
    if (this.timeline().length > 0) {
      sources.push(`${this.timeline().length} court events`);
    }
    if (!sources.length && packet.source_list.length) {
      sources.push(`${packet.source_list.length} packet sources`);
    }
    return sources.length ? `Checked sources: ${sources.join(', ')}.` : 'Checked sources: linked matter record.';
  }

  private preparationBriefText(): string {
    const matter = this.matter();
    const brief = this.preparationBrief();
    if (!matter || !brief) {
      return '';
    }
    const lines = [
      `${matter.cnr_number || 'Matter'} · ${matter.title}`,
      matter.court_name,
    ];
    if (brief.hasLastOrder) {
      lines.push('', `Last order: ${brief.lastOrder}`);
    }
    if (brief.actions.length) {
      lines.push('', `${this.preparationActionHeading()}:`, ...brief.actions.map(action => `• ${action}`));
    } else {
      lines.push('', `${this.preparationActionHeading()}:`, '• No pending actions found in the linked sources checked.');
    }
    if (brief.missing.length) {
      lines.push('', 'Missing:', ...brief.missing.map(item => `• ${item}`));
    }
    lines.push('', brief.sourceLine, `— OmInsights, checked ${this.formatDateTime(this.readinessPacket()?.generated_at || '')}`);
    return lines.filter(line => line !== undefined).join('\n').trim();
  }

  private timelineSummaryText(): string {
    const matter = this.matter();
    const events = this.timelineForDisplay();
    if (!matter || !events.length) {
      return '';
    }

    const filedLine = matter.filing_date ? `Filed ${this.formatDate(matter.filing_date)}` : 'Filing date not set';
    const selectedEvents = this.timelineSummaryEvents(events);
    const lines = [
      `${matter.cnr_number || 'Matter'} · ${matter.title}`,
      [matter.court_name, filedLine].filter(Boolean).join(' · '),
      '',
      'Key history:',
      ...selectedEvents.map(event => `• ${this.formatDate(event.event_date)}: ${this.shortTimelineText(this.timelineSummaryEventText(event), 120)}`),
      '',
      `Status: ${this.statusLabel(matter)}. ${events.length} court event${events.length === 1 ? '' : 's'} checked.`,
      `— OmInsights, ${this.formatDateTime(new Date().toISOString())}`,
    ];
    return lines.filter(Boolean).join('\n').trim();
  }

  private timelineSummaryEvents(events: LegalTimelineEvent[]): LegalTimelineEvent[] {
    const chronological = [...events].reverse();
    const selected: LegalTimelineEvent[] = [];
    const add = (event: LegalTimelineEvent | undefined): void => {
      if (!event) {
        return;
      }
      const key = this.timelineEventKey(event);
      if (selected.some(existing => this.timelineEventKey(existing) === key)) {
        return;
      }
      selected.push(event);
    };

    add(chronological[0]);
    add(events.find(event => this.isDisposalEvent(event)));
    add(events.find(event => Boolean(event.hearing_note)));
    add(events.find(event => this.timelineHasOrder(event)));
    add(events[0]);

    for (const event of events) {
      if (selected.length >= 5) {
        break;
      }
      if (this.timelineDisplayTier(event) === 'highlighted') {
        add(event);
      }
    }

    return selected
      .slice(0, 5)
      .sort((left, right) => (left.event_date || '').localeCompare(right.event_date || ''));
  }

  private timelineSummaryEventText(event: LegalTimelineEvent): string {
    const label = event.title || this.timelineEventLabel(event);
    const detail = this.timelinePlainDescription(event);
    if (detail && detail.toLowerCase() !== label.toLowerCase()) {
      return `${label} - ${detail}`;
    }
    return detail || label;
  }

  private orderCountLabel(count: number): string {
    if (count <= 0) {
      return '';
    }
    return `${count} order${count === 1 ? '' : 's'} analyzed`;
  }

  private copyPreparationBriefFallback(text: string): void {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (copied) {
      this.toast.success({ title: 'Preparation note copied', message: 'Plain text is ready to paste into WhatsApp or SMS.' });
      return;
    }
    this.toast.error({ title: 'Copy failed', message: 'Select the brief text manually and copy it.' });
  }

  private copyTextFallback(text: string, successTitle: string, successMessage: string): void {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (copied) {
      this.toast.success({ title: successTitle, message: successMessage });
      return;
    }
    this.toast.error({ title: 'Copy failed', message: 'Select the text manually and copy it.' });
  }

  private toShortSentence(value: string): string {
    const normalized = value.replace(/\s+/g, ' ').trim();
    if (normalized.length <= 120) {
      return normalized;
    }
    return `${normalized.slice(0, 117).trim()}...`;
  }

  private uniqueStrings(values: string[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const value of values) {
      const normalized = value.trim();
      const key = normalized.toLowerCase();
      if (!normalized || seen.has(key)) {
        continue;
      }
      seen.add(key);
      result.push(normalized);
    }
    return result;
  }

  obligationSourceLabel(obligation: LegalObligation): string {
    const explicitLabels = (obligation.source_labels ?? [])
      .map(source => (source.label || '').trim())
      .filter(Boolean);
    if (explicitLabels.length > 0) {
      const [first] = explicitLabels;
      const remaining = explicitLabels.length - 1;
      return remaining > 0 ? `Checked sources: ${first} + ${remaining} more` : `Checked source: ${first}`;
    }
    const refs = obligation.source_refs ?? [];
    if (refs.length > 0) {
      const labels = refs.map(ref => this.obligationSourceRefLabel(ref)).filter(Boolean);
      if (labels.length > 0) {
        const [first] = labels;
        const remaining = labels.length - 1;
        return remaining > 0 ? `Checked sources: ${first} + ${remaining} more` : `Checked source: ${first}`;
      }
    }
    if ((obligation.source_ref || '').startsWith('post_hearing:')) {
      return 'Source: hearing note';
    }
    if (obligation.source_ref) {
      return `Checked source: ${this.humanSourceRef(obligation.source_ref)}`;
    }
    if (obligation.source_order_id) {
      return 'Checked source: court order record';
    }
    if (obligation.source_document_id || obligation.source_order_document_id) {
      return 'Checked source: linked court document';
    }
    return obligation.source_ref ? 'Checked source: imported court record' : '';
  }

  private obligationSourceRefLabel(ref: unknown): string {
    if (typeof ref === 'string') {
      return this.humanSourceRef(ref);
    }
    if (!ref || typeof ref !== 'object') {
      return '';
    }
    const record = ref as Record<string, unknown>;
    const label = this.asString(record['label']);
    if (label) {
      return label;
    }
    const type = this.asString(record['type']);
    if (type === 'court_snapshot') return 'court record';
    if (type === 'uploaded_document') return 'linked file';
    if (type === 'lawyer_note') return 'matter notes';
    if (type === 'hearing_outcome') return 'hearing note';
    if (type === 'timeline_event') return 'timeline event';
    if (type === 'representation_context') return 'representation details';
    if (type === 'existing_obligation') return 'existing obligation';
    return type ? this.titleCase(type.replace(/_/g, ' ')) : '';
  }

  obligationConfidenceLabel(obligation: LegalObligation): string {
    const label = (obligation.confidence_label || '').toLowerCase();
    if (label === 'candidate') {
      return 'Candidate';
    }
    if (label === 'needs_careful_review') {
      return 'Needs careful review';
    }
    if (label === 'cannot_determine' || obligation.review_status === 'cannot_determine') {
      return 'Cannot determine';
    }
    return obligation.trust_state === 'ai_extracted_needs_review' ? 'Candidate' : '';
  }

  obligationConfidenceClass(obligation: LegalObligation): string {
    const label = (obligation.confidence_label || '').toLowerCase();
    if (label === 'candidate') {
      return 'bg-sky-50 text-sky-700 border-sky-200';
    }
    if (label === 'needs_careful_review' || label === 'cannot_determine' || obligation.review_status === 'cannot_determine') {
      return 'bg-slate-50 text-slate-700 border-slate-200';
    }
    return 'bg-gray-50 text-gray-600 border-gray-200';
  }

  setTab(tab: MatterDetailTab, options: { userSelected?: boolean } = { userSelected: true }): void {
    if (options.userSelected !== false) {
      this.hasExplicitTabSelection.set(true);
    }
    this.activeTab.set(tab);
  }

  private applyTabFromQueryParam(): void {
    const tabParam = this.route.snapshot.queryParamMap.get('tab');
    if (tabParam === 'obligations' || tabParam === 'timeline' || tabParam === 'overview' || tabParam === 'readiness') {
      this.activeTab.set(tabParam);
      this.hasExplicitTabSelection.set(true);
    }
  }

  private applyDefaultTabForMatter(matter: LegalMatter): void {
    if (this.hasExplicitTabSelection() || this.hasAppliedMatterDefaultTab()) {
      return;
    }
    const targetTab = matter.primary_action?.target_tab;
    if (!targetTab || !isLegalMatterDetailTab(targetTab) || targetTab === 'overview') {
      this.hasAppliedMatterDefaultTab.set(true);
      return;
    }
    this.setTab(targetTab, { userSelected: false });
    this.hasAppliedMatterDefaultTab.set(true);
  }

  timelineEventLabel(event: LegalTimelineEvent): string {
    return this.titleCase(event.event_type);
  }

  timelineEventKey(event: LegalTimelineEvent): string {
    return event.event_id
      || event.source_ref
      || [
        event.event_date || 'unknown-date',
        event.event_type || 'event',
        event.title || 'untitled',
        (event.description || '').slice(0, 80),
      ].join('|');
  }

  timelineDisplayTier(event: LegalTimelineEvent): TimelineDisplayTier {
    if (
      this.timelineHasOrder(event)
      || Boolean(event.hearing_note)
      || this.timelineLinkedDocumentIds(event).length > 0
      || this.timelineObligations(event).length > 0
      || this.latestTimelineEventKeys().has(this.timelineEventKey(event))
    ) {
      return 'highlighted';
    }

    if (this.isTimelineOlderThanYears(event, 2) || this.isRoutineTimelineEvent(event)) {
      return 'compact';
    }

    if (event.importance === 'important' || this.hasRichDescription(event) || this.isTimelineWithinMonths(event, 12)) {
      return 'normal';
    }

    return 'compact';
  }

  timelineEventClasses(event: LegalTimelineEvent): Record<string, boolean> {
    const tier = this.timelineDisplayTier(event);
    return {
      'timeline-event--highlighted': tier === 'highlighted',
      'timeline-event--normal': tier === 'normal',
      'timeline-event--compact': tier === 'compact',
      'timeline-event--expanded': this.isTimelineEventExpanded(event),
      'timeline-event--accent-disposal': this.isDisposalEvent(event),
      'timeline-event--accent-note': Boolean(event.hearing_note),
      'timeline-event--accent-order': this.timelineHasOrder(event),
      'timeline-event--accent-document': this.timelineLinkedDocumentIds(event).length > 0,
    };
  }

  isTimelineEventExpanded(event: LegalTimelineEvent): boolean {
    return this.expandedTimelineEventIds().has(this.timelineEventKey(event));
  }

  shouldShowTimelineNudge(event: LegalTimelineEvent): boolean {
    return this.timelineNudgeEventKeys().has(this.timelineEventKey(event));
  }

  timelineCompactSummary(event: LegalTimelineEvent): string {
    const summary = this.timelinePlainDescription(event) || event.title || this.timelineEventLabel(event);
    if (event.next_hearing_date && !summary.toLowerCase().includes('adjourn')) {
      return `${this.shortTimelineText(summary, 72)} · next ${this.formatDate(event.next_hearing_date)}`;
    }
    return this.shortTimelineText(summary, 96);
  }

  obligationSourceUrl(obligation: LegalObligation): string | null {
    const labelledUrl = (obligation.source_labels ?? [])
      .map(source => source.url || null)
      .map(url => this.safeObligationSourceUrl(url))
      .find((url): url is string => Boolean(url));
    if (labelledUrl) return labelledUrl;
    const refUrl = (obligation.source_refs ?? [])
      .map(ref => {
        if (!ref || typeof ref !== 'object') {
          return null;
        }
        return this.safeObligationSourceUrl(this.asString((ref as Record<string, unknown>)['url']));
      })
      .find((url): url is string => Boolean(url));
    if (refUrl) return refUrl;
    if (!obligation.source_order_id) return null;
    const orderRecord = this.courtOrderRecords().find(
      record => record.id.startsWith(obligation.source_order_id!) ||
                record.searchText.includes(obligation.source_order_id!)
    );
    return orderRecord?.orderUrl || null;
  }

  private safeObligationSourceUrl(url: string | null | undefined): string | null {
    const value = (url || '').trim();
    if (!value) {
      return null;
    }
    if (/^https?:\/\//i.test(value) || value.startsWith('/my/')) {
      return value;
    }
    if (value.startsWith('/documents/')) {
      return '/my/business/documents';
    }
    return null;
  }

  // --- Timeline note helpers ---
  timelineDotClass(event: LegalTimelineEvent): string {
    const latest = this.latestTimelineEventKeys().has(this.timelineEventKey(event)) ? ' is-latest' : '';
    if (this.isDisposalEvent(event)) return `has-disposal${latest}`;
    if (event.hearing_note || event.event_type === 'post_hearing_note' || event.event_type === 'hearing_outcome') return `has-note${latest}`;
    if (this.timelineHasOrder(event) || event.linked_document_id) return `has-order${latest}`;
    return latest.trim();
  }

  timelineLinkedDocuments(event: LegalTimelineEvent): TimelineLinkedDocument[] {
    const noteIds = new Set(event.note_document_ids ?? []);
    return this.timelineDocumentRefs(this.timelineLinkedDocumentIds(event), noteIds);
  }

  timelineSourceLinkedDocuments(event: LegalTimelineEvent): TimelineLinkedDocument[] {
    const noteIds = new Set(event.note_document_ids ?? []);
    return this.timelineDocumentRefs(
      this.timelineLinkedDocumentIds(event).filter(id => !noteIds.has(id)),
      noteIds,
    );
  }

  timelineNoteLinkedDocuments(event: LegalTimelineEvent): TimelineLinkedDocument[] {
    const noteIds = new Set(event.note_document_ids ?? []);
    return this.timelineDocumentRefs(event.note_document_ids ?? [], noteIds);
  }

  private timelineDocumentRefs(ids: string[], noteIds: ReadonlySet<string>): TimelineLinkedDocument[] {
    const seen = new Set<string>();
    return ids.filter(id => {
      if (!id || seen.has(id)) {
        return false;
      }
      seen.add(id);
      return true;
    }).map(id => ({
      id,
      name: this.documentName(id),
      noteLinked: noteIds.has(id),
    }));
  }

  isTimelineDocumentLinked(event: LegalTimelineEvent, documentId: string): boolean {
    return this.timelineLinkedDocumentIds(event).includes(documentId);
  }

  private timelineLinkedDocumentIds(event: LegalTimelineEvent): string[] {
    return event.linked_document_ids?.length
      ? event.linked_document_ids
      : event.linked_document_id
        ? [event.linked_document_id]
        : [];
  }

  documentName(documentId: string): string {
    return this.documents().find(document => document.id === documentId)?.name || 'Selected file';
  }

  isDocumentRequiredByWorkflow(documentId: string): boolean {
    return this.documentWorkflowUsageLabel(documentId) !== null;
  }

  documentWorkflowUsageLabel(documentId: string): string | null {
    const timelineEvents = this.timeline();
    if (timelineEvents.some(event => (event.note_document_ids ?? []).includes(documentId))) {
      return 'Hearing note';
    }
    if (timelineEvents.some(event => this.timelineLinkedDocumentIds(event).includes(documentId))) {
      return 'Hearing link';
    }
    if (this.obligations().some(obligation => (obligation.proof_document_ids ?? []).includes(documentId))) {
      return 'Proof link';
    }
    return null;
  }

  obligationProofStatusHint(obligation: LegalObligation): string {
    const proofIds = obligation.proof_document_ids ?? [];
    if (!proofIds.length) {
      return 'No proof linked yet.';
    }
    const documentsById = new Map(this.documents().map(document => [document.id, document]));
    const allAnalyzed = proofIds.every(documentId => {
      const document = documentsById.get(documentId);
      return document && this.isProcessedDocumentStatus(document.status);
    });
    if (!allAnalyzed) {
      return 'Proof linked. Document not yet analyzed.';
    }
    return `${proofIds.length} linked as proof.`;
  }

  timelineTopObligations(event: LegalTimelineEvent): LegalObligation[] {
    const obligations = this.timelineObligations(event);
    if (!event.hearing_note) {
      return obligations;
    }
    return obligations.filter(obligation => !(event.event_id && obligation.source_event_id === event.event_id));
  }

  timelineNoteObligations(event: LegalTimelineEvent): LegalObligation[] {
    if (!event.hearing_note || !event.event_id) {
      return [];
    }
    const hiddenText = this.timelineVisibleNoteDirections(event)
      .map(value => normalizeTimelineText(value))
      .filter(Boolean);
    const seen = new Set<string>();
    return this.timelineObligations(event)
      .filter(obligation => obligation.source_event_id === event.event_id)
      .filter(obligation => {
        const normalized = normalizeTimelineText(this.timelineObligationText(obligation));
        if (!normalized || seen.has(normalized)) {
          return false;
        }
        seen.add(normalized);
        return !hiddenText.some(text => normalized === text || text.includes(normalized) || normalized.includes(text));
      });
  }

  timelineObligationText(obligation: LegalObligation): string {
    return (obligation.lawyer_action || obligation.description || '').trim();
  }

  private timelineObligations(event: LegalTimelineEvent): LegalObligation[] {
    const orderIds = event.source_order_ids?.length
      ? event.source_order_ids
      : event.source_order_id
        ? [event.source_order_id]
        : [];
    return this.obligations().filter(obligation =>
      (event.event_id && obligation.source_event_id === event.event_id) ||
      (obligation.source_order_id && orderIds.includes(obligation.source_order_id))
    ).slice(0, 3);
  }

  isPassedDate(dateStr: string | null | undefined): boolean {
    if (!dateStr) return false;
    return dateStr < this.todayIso();
  }

  timelineContextReasons(event: LegalTimelineEvent): string {
    return (event.context_reasons ?? [])
      .filter(reason => reason !== 'missing_business_detail')
      .map(reason => this.titleCase(reason))
      .join(', ');
  }

  timelineBusinessText(event: LegalTimelineEvent): string | null {
    return buildLegalTimelineNarrative(event).businessText;
  }

  timelineCourtOfficerText(event: LegalTimelineEvent): string | null {
    return buildLegalTimelineNarrative(event).courtOfficerText;
  }

  timelineVisibleNoteDirections(event: LegalTimelineEvent): string[] {
    const seen = new Set<string>();
    return (event.note_directions ?? [])
      .map(direction => String(direction || '').trim())
      .filter(direction => {
        const normalized = normalizeTimelineText(direction);
        if (!normalized || seen.has(normalized)) {
          return false;
        }
        seen.add(normalized);
        return true;
      });
  }

  hasRichDescription(event: LegalTimelineEvent): boolean {
    return buildLegalTimelineNarrative(event).hasRichDescription;
  }

  private timelineHasOrder(event: LegalTimelineEvent): boolean {
    const eventType = (event.event_type || '').toLowerCase();
    const title = (event.title || '').toLowerCase();
    return Boolean(event.source_order_id || event.source_order_ids?.length)
      || eventType === 'order_passed'
      || eventType === 'judgment'
      || title.includes('order passed')
      || title.includes('judgment');
  }

  private isTimelineNudgeCandidate(event: LegalTimelineEvent): boolean {
    if (!event.event_id || event.hearing_note || !this.isPassedDate(event.event_date)) {
      return false;
    }
    if (event.importance !== 'important' && event.importance !== 'critical') {
      return false;
    }
    if (this.timelineDisplayTier(event) === 'compact') {
      return false;
    }
    return this.isTimelineWithinMonths(event, 6);
  }

  private isTimelineWithinMonths(event: LegalTimelineEvent, months: number): boolean {
    const eventMs = this.parseBackendDateTimeMs(event.event_date);
    if (Number.isNaN(eventMs)) {
      return false;
    }
    const todayMs = this.parseBackendDateTimeMs(this.todayIso());
    const windowMs = months * 31 * 86_400_000;
    return eventMs <= todayMs && eventMs >= todayMs - windowMs;
  }

  private isTimelineOlderThanYears(event: LegalTimelineEvent, years: number): boolean {
    const eventMs = this.parseBackendDateTimeMs(event.event_date);
    if (Number.isNaN(eventMs)) {
      return false;
    }
    const todayMs = this.parseBackendDateTimeMs(this.todayIso());
    return todayMs - eventMs > years * 366 * 86_400_000;
  }

  private isRoutineTimelineEvent(event: LegalTimelineEvent): boolean {
    if (event.importance === 'important' || event.importance === 'critical') {
      return false;
    }
    const text = `${event.title || ''} ${this.timelinePlainDescription(event)}`.toLowerCase();
    const highSignal = /\b(costs?|dismiss(?:ed|al)?|disposed|decree|judg(?:e)?ment|direct(?:ed|ion)?|file|written statement|ws|reply|counter|deposit|pay|produce|evidence|arguments?|stay|restore|restoration|allowed|rejected|ex[-\s]?parte|compliance)\b/.test(text);
    if (highSignal) {
      return false;
    }
    const routineSignal = /\b(adjourn(?:ed)?|for hearing|call on|posted|next date|await(?:ing)? notice|notice)\b/.test(text);
    const routineTitle = ['hearing', 'court hearing', 'notice'].includes((event.title || '').toLowerCase());
    return routineSignal || routineTitle || !this.hasRichDescription(event);
  }

  timelinePlainDescription(event: LegalTimelineEvent): string {
    return buildLegalTimelineNarrative(event).plainDescription;
  }

  private shortTimelineText(value: string, maxLength: number): string {
    const normalized = value.replace(/\s+/g, ' ').trim();
    if (normalized.length <= maxLength) {
      return normalized;
    }
    const truncated = normalized.slice(0, maxLength - 3);
    const lastSpace = truncated.lastIndexOf(' ');
    return `${(lastSpace > 40 ? truncated.slice(0, lastSpace) : truncated).trim()}...`;
  }

  isDisposalEvent(event: LegalTimelineEvent): boolean {
    const title = (event.title || '').toLowerCase();
    return title.includes('disposed') || title.includes('dismissed') || title.includes('judgment') || title.includes('decree');
  }

  promptTimelineNote(event: LegalTimelineEvent): void {
    this.activeTimelineEventId.set(event.event_id ?? null);
    this.hearingDate.set(event.event_date || this.todayIso());
    this.hearingOutcome.set(event.hearing_note || '');
    this.hearingDirections.set((event.note_directions ?? []).join('\n'));
    this.hearingDocumentIds.set(new Set(event.note_document_ids ?? []));
    this.showHearingCapture.set(true);
    this.activeTab.set('timeline');
    this.captureInitialHearingState();
  }

  closeHearingCapture(force = false): void {
    if (force) {
      this.performCloseHearingCapture();
      return;
    }
    if (this.hasUnsavedHearingCaptureChanges()) {
      this.showCloseHearingCaptureConfirm.set(true);
      return;
    }
    this.performCloseHearingCapture();
  }

  private performCloseHearingCapture(): void {
    this.showHearingCapture.set(false);
    this.activeTimelineEventId.set(null);
    this.resetHearingCapture();
  }

  confirmCloseHearingCapture(): void {
    this.showCloseHearingCaptureConfirm.set(false);
    this.closeHearingCapture(true);
  }

  cancelCloseHearingCapture(): void {
    this.showCloseHearingCaptureConfirm.set(false);
  }

  closeHearingCaptureConfirmMessage(): string {
    return 'Discard the unsaved hearing note changes?';
  }

  deleteMatterConfirmMessage(): string {
    const matter = this.matter();
    if (!matter) {
      return 'Delete this matter? This action cannot be undone.';
    }
    return `Delete "${matter.title}"? This permanently deletes this matter and all its linked data. You can re-import from CNR if needed.`;
  }

  onHearingDocumentToggle(documentId: string, event: Event): void {
    const target = event.target instanceof HTMLInputElement ? event.target : null;
    const checked = target?.checked ?? false;
    this.hearingDocumentIds.update(current => {
      const next = new Set(current);
      if (checked) {
        next.add(documentId);
      } else {
        next.delete(documentId);
      }
      return next;
    });
  }

  isHearingDocumentSelected(documentId: string): boolean {
    return this.hearingDocumentIds().has(documentId);
  }

  private changeSignalPriority(changeSignal: LegalChangeSignal): number {
    const severityRank: Record<string, number> = {
      critical: 0,
      high: 1,
      medium: 2,
      low: 3,
    };
    const severity = String(changeSignal.severity || '').toLowerCase();
    if (severity in severityRank) {
      const materiality = typeof changeSignal.materiality_score === 'number' ? changeSignal.materiality_score : 0;
      return severityRank[severity] * 1000 - materiality;
    }
    const priorities: Record<string, number> = {
      next_date_changed: 1,
      next_date_cleared: 1,
      status_changed: 2,
      new_order_records: 3,
      new_order_pdf_available: 4,
      last_hearing_changed: 6,
      new_timeline_events: 7,
      new_application_records: 8,
      process_service_update: 9,
      registry_defect_update: 10,
      bench_changed: 20,
      cause_list_update: 21,
      notice_update: 22,
      filed_document_update: 23,
      connected_matter_update: 24,
      lower_court_context_update: 25,
      caveat_update: 26,
      criminal_context_update: 27,
      provider_analysis_update: 28,
      provider_warnings: 50,
    };
    return priorities[changeSignal.change_kind] ?? 99;
  }

  markCourtUpdatesReviewed(): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }
    const changeIds = this.newChangeSignals()
      .map(changeSignal => changeSignal.change_id)
      .filter((changeId): changeId is string => Boolean(changeId));
    if (!changeIds.length) {
      return;
    }
    forkJoin(changeIds.map(changeId => this.store.reviewChangeSignal(matter.matter_id, changeId, true)))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.toast.success({ title: 'Court updates cleared', message: 'Marked reviewed.' }),
        error: () => this.toast.error({ title: 'Could not clear updates', message: 'Please try again.' }),
      });
  }

  private courtUpdateSummary(result: LegalMatterCheckUpdatesResult): string {
    if (result.refresh_summary?.headline) {
      return result.refresh_summary.headline;
    }
    if (result.created_change_signal_count) {
      return this.countLabel(result.created_change_signal_count, 'court update')!;
    }
    const parts = [
      this.countLabel(result.created_timeline_count, 'hearing row'),
      this.countLabel(result.created_obligation_count, 'order review'),
    ].filter(Boolean);
    return parts.length ? `${parts.join(', ')} added.` : 'Matter facts changed.';
  }

  private noCourtUpdateMessage(result: LegalMatterCheckUpdatesResult): string {
    if (result.refresh_summary?.headline) {
      return result.refresh_summary.headline;
    }
    const providerModifiedAt = result.matter.provider_data_modified_at;
    if (providerModifiedAt) {
      return `Court record checked. Provider last updated: ${this.formatDateTime(providerModifiedAt)}.`;
    }
    const checkedAt = result.checked_at || result.matter.last_synced_at;
    if (checkedAt) {
      return `Court record checked at ${this.formatDateTime(checkedAt)}.`;
    }
    return 'Court record checked.';
  }

  private courtCheckStatusNotice(result: LegalMatterCheckUpdatesResult): string {
    if (result.status === 'no_cnr') {
      return 'Add a CNR before checking court updates.';
    }
    if (result.status === 'provider_unavailable') {
      return 'Court data could not be checked right now. The last saved court record is still shown.';
    }
    if (result.status === 'refresh_requested' || result.status === 'refreshing') {
      return 'Court record is still updating. The saved court record is still shown.';
    }
    if (result.status === 'refresh_timeout') {
      return 'Court record is still updating. Try again later.';
    }
    if (result.status === 'not_found_after_refresh') {
      return 'No newer court record was found after checking the provider.';
    }
    return 'Court record checked.';
  }

  private countLabel(count: number, label: string): string | null {
    if (!count) {
      return null;
    }
    return `${count} ${label}${count === 1 ? '' : 's'}`;
  }

  obligationStatusLabel(obligation: LegalObligation): string {
    const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
    if (['', 'needs_review', 'unreviewed', 'cannot_determine'].includes(reviewStatus)) {
      return 'Needs lawyer review';
    }
    if (['accepted', 'approved', 'verified', 'reviewed', 'edited'].includes(reviewStatus)) {
      return 'Confirmed obligation';
    }
    if (reviewStatus === 'dismissed' || reviewStatus === 'rejected' || reviewStatus === 'ignored') {
      return 'Marked not applicable';
    }
    if (reviewStatus === 'done') {
      return 'Completed';
    }
    return this.titleCase(obligation.status ?? obligation.review_status);
  }

  obligationStatusClass(obligation: LegalObligation): string {
    if (
      obligation.status === 'accepted' ||
      obligation.status === 'done' ||
      ['verified', 'edited'].includes(obligation.review_status)
    ) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (obligation.status === 'dismissed') {
      return 'bg-gray-50 text-gray-600 border-gray-200';
    }
    return 'bg-slate-50 text-slate-700 border-slate-200';
  }

  private hasSyncFailure(matter: LegalMatter): boolean {
    return ['refresh_failed', 'provider_unavailable'].includes(matter.sync_status || '');
  }

  private syncAgeDays(matter: LegalMatter): number {
    if (!matter.last_synced_at) {
      return Number.POSITIVE_INFINITY;
    }
    const checkedAt = this.parseBackendDateTimeMs(matter.last_synced_at);
    if (Number.isNaN(checkedAt)) {
      return Number.POSITIVE_INFINITY;
    }
    return Math.max(0, Math.floor((Date.now() - checkedAt) / 86_400_000));
  }

  private parseBackendDateTimeMs(value: string | null | undefined): number {
    const raw = String(value || '').trim();
    if (!raw) {
      return Number.NaN;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      return new Date(`${raw}T00:00:00`).getTime();
    }
    const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
    return new Date(hasTimezone ? raw : `${raw}Z`).getTime();
  }

  private titleCase(value: string | null | undefined): string {
    if (!value) {
      return '-';
    }
    return value
      .replace(/_/g, ' ')
      .replace(/\b\w/g, letter => letter.toUpperCase());
  }

  private detailLoadErrorMessage(error: unknown): string {
    const status = error && typeof error === 'object' && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : undefined;

    if (status === 0) {
      return 'Matter details did not load. Keep this tab open and retry in a moment.';
    }
    if (status === 404) {
      return 'This matter could not be found for the current workspace.';
    }
    return 'The matter could not be opened. Please retry in a moment.';
  }

  private scrollToLinkedDocuments(): void {
    this.activeTab.set('overview');
    setTimeout(() => {
      const element = document.getElementById('linked-documents');
      element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  private hydrateDocumentLinks(matter: LegalMatter): void {
    const links = matter.linked_document_links?.length
      ? matter.linked_document_links
      : matter.linked_document_ids.map(documentId => ({ document_id: documentId, role: 'other' as const }));
    this.linkedDocumentIds.set(new Set(links.map(link => link.document_id)));
    this.documentRoles.set(links.reduce<Record<string, LegalMatterDocumentRole>>((roles, link) => ({
      ...roles,
      [link.document_id]: link.role,
    }), {}));
  }

  private directionLines(): string[] {
    return this.hearingDirections()
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean);
  }

  private resetHearingCapture(): void {
    this.hearingDate.set(this.todayIso());
    this.hearingClientRequestId.set(newLegalClientRequestId());
    this.hearingOutcome.set('');
    this.hearingNextDate.set('');
    this.hearingDirections.set('');
    this.hearingDocumentIds.set(new Set<string>());
    this.initialHearingCaptureState.set('');
  }

  private captureInitialHearingState(): void {
    this.initialHearingCaptureState.set(this.currentHearingCaptureState());
  }

  private hasUnsavedHearingCaptureChanges(): boolean {
    return this.showHearingCapture() && this.initialHearingCaptureState() !== this.currentHearingCaptureState();
  }

  private currentHearingCaptureState(): string {
    return JSON.stringify({
      event_id: this.activeTimelineEventId(),
      hearing_date: this.hearingDate(),
      outcome: this.hearingOutcome(),
      next_date: this.hearingNextDate(),
      directions: this.hearingDirections(),
      document_ids: Array.from(this.hearingDocumentIds()).sort(),
    });
  }

  private todayIso(): string {
    return legalCourtTodayIso();
  }

  private isDocumentRole(value: string): value is LegalMatterDocumentRole {
    return DOCUMENT_ROLE_OPTIONS.some(option => option.value === value);
  }

  private asRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  }

  private asString(value: unknown): string {
    return typeof value === 'string' ? value : '';
  }

  private isProcessedDocumentStatus(status: string | null | undefined): boolean {
    const normalized = String(status || '').trim().toLowerCase();
    return normalized === 'processed' || normalized === 'completed';
  }

  statusChipClass(matter: LegalMatter): string {
    if (matter.status === 'inactive_over_limit') {
      return 'bg-rose-200/80 text-rose-900 border-rose-400 font-bold';
    }
    if (matter.case_lifecycle?.state === 'disposed' || matter.case_lifecycle?.state === 'abated' || matter.case_lifecycle?.state === 'transferred') {
      return 'bg-slate-200/80 text-slate-800 border-slate-400 font-bold';
    }
    if (matter.case_lifecycle?.state === 'stayed') {
      return 'bg-slate-200/80 text-slate-800 border-slate-400 font-bold';
    }
    if (matter.status === 'active') {
      return 'bg-slate-100 text-slate-800 border-slate-300 font-bold';
    }
    if (matter.status === 'stayed') {
      return 'bg-slate-200/80 text-slate-800 border-slate-400 font-bold';
    }
    if (matter.status === 'disposed') {
      return 'bg-slate-200/80 text-slate-800 border-slate-400 font-bold';
    }
    return 'bg-gray-200/80 text-gray-800 border-gray-400 font-bold';
  }

  statusDotClass(matter: LegalMatter): string {
    if (matter.status === 'inactive_over_limit') {
      return 'bg-rose-500';
    }
    if (matter.case_lifecycle?.state === 'stayed' || matter.status === 'stayed') {
      return 'bg-slate-500';
    }
    if (
      matter.case_lifecycle?.state === 'disposed' ||
      matter.case_lifecycle?.state === 'abated' ||
      matter.case_lifecycle?.state === 'transferred' ||
      matter.status === 'disposed'
    ) {
      return 'bg-slate-500';
    }
    if (matter.status === 'active') {
      return 'bg-slate-500';
    }
    return 'bg-gray-400';
  }
}
