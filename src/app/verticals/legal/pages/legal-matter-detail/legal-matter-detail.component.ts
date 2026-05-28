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
import { EMPTY, forkJoin } from 'rxjs';
import { catchError, distinctUntilChanged, map, switchMap, tap } from 'rxjs/operators';
import { BusinessService } from '@core/services/business.service';
import { ToastService } from '@core/services/toast.service';
import {
  ArrowLeft,
  Check,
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
  TriangleAlert, ChevronDown, MoreHorizontal,
  X,
} from 'lucide-angular';
import { LegalMatterFormComponent } from '../../components/legal-matter-form/legal-matter-form.component';
import { MatterIntelligenceBriefComponent } from '../../components/matter-intelligence-brief/matter-intelligence-brief.component';
import {
  CLIENT_ROLE_OPTIONS,
  COURT_TYPE_OPTIONS,
  DOCUMENT_ROLE_OPTIONS,
  LegalChangeSignal,
  LegalCourtOrderDraft,
  LegalMatterCheckUpdatesResult,
  LegalMatter,
  LegalMatterDocumentLink,
  LegalMatterDocumentRole,
  LegalMatterFormPayload,
  LegalMatterSourceSnapshot,
  LegalObligation,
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
import { LegalMatterStore } from '../../stores/legal-matter.store';
import { ConfirmDialogComponent } from '@shared/components/modals';
import { readableDocumentIssue } from '@shared/utils/document-issue.util';
import {
  buildLegalCourtDateDisplay,
  courtDateDeltaDays,
  legalCourtTodayIso,
  type LegalCourtDateDisplay,
} from '../../utils/court-date-display.util';

type MatterDetailTab = 'overview' | 'timeline' | 'obligations' | 'readiness';
type TimelineDisplayTier = 'highlighted' | 'normal' | 'compact';

interface MatterDocument {
  id: string;
  name: string;
  projectId: string;
  projectName: string;
  status: string;
  processingError?: string | null;
  uploadedAt: string;
}

interface TimelineLinkedDocument {
  id: string;
  name: string;
  noteLinked: boolean;
}

interface TimelineMonthGroup {
  month: string;
  events: LegalTimelineEvent[];
}

interface TimelineYearGroup {
  year: string;
  count: number;
  months: TimelineMonthGroup[];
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

interface SourceSnapshotSummary {
  title: string;
  courtLine: string;
  partiesLine: string;
  snapshotKind: string;
  cnrNumber: string;
  caseNumber: string;
  filingNumber: string;
  nextDate: string;
  filingDate: string;
  limitationDate: string;
  timelineCount: number;
  orderCount: number;
  obligationCount: number;
  changeSignalCount: number;
  trustState: string;
}

interface HeroCourtDateState {
  label: string;
  value: string;
  detail: string;
  source: string;
}

interface CaseDiaryItem {
  label: string;
  value: string;
  hint?: string;
}

interface CaseDiarySection {
  title: string;
  items: CaseDiaryItem[];
}

interface LegalContextItem {
  label: string;
  value: string;
  detail?: string;
  attention?: boolean;
}

interface CaseOriginItem {
  label: string;
  value: string;
  detail?: string;
}

interface CourtOrderRecord {
  id: string;
  title: string;
  subtitle: string;
  orderUrl: string;
  textAvailable: boolean;
  markdownAvailable: boolean;
  warningCount: number;
  searchText: string;
  pdfStatus: string;
  linkedDocumentId: string;
}

interface PreparationBrief {
  checkedLine: string;
  lastOrder: string;
  hasLastOrder: boolean;
  actions: string[];
  missing: string[];
  warnings: string[];
  sourceLine: string;
  isCurrent: boolean;
  needsOrderPdf: boolean;
  aiUnavailable: boolean;
}

interface PreparationWarning {
  message: string;
  priority: number;
}

@Component({
  selector: 'app-legal-matter-detail',
  standalone: true,
  imports: [FormsModule, RouterLink, NgClass, NgTemplateOutlet, SlicePipe, LucideAngularModule, LegalMatterFormComponent, MatterIntelligenceBriefComponent, ConfirmDialogComponent],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({
        ArrowLeft,
        Check,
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
        TriangleAlert, ChevronDown, MoreHorizontal,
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
  readonly isExtractingObligations = this.store.isExtractingObligations;
  readonly isWorkflowsLoading = this.store.isWorkflowsLoading;
  readonly lastExtractionRun = this.store.lastExtractionRun;
  readonly documentRoleOptions = DOCUMENT_ROLE_OPTIONS;

  readonly isEditing = signal(false);
  readonly activeTab = signal<MatterDetailTab>('overview');
  readonly detailLoadError = signal<string | null>(null);
  readonly showDeleteConfirm = signal(false);
  readonly showHearingCapture = signal(false);
  readonly showCloseHearingCaptureConfirm = signal(false);
  readonly showSourceSnapshot = signal(false);
  readonly showActionsMenu = signal(false);
  readonly showCaseDetails = signal(false);
  readonly showReadinessDetail = signal(false);
  readonly expandedTimelineEventIds = signal<Set<string>>(new Set<string>());
  readonly expandedTimelineYears = signal<Set<string>>(new Set<string>());
  readonly collapsedTimelineYears = signal<Set<string>>(new Set<string>());
  readonly editingObligationId = signal<string | null>(null);
  readonly obligationEditDescription = signal('');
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

  readonly nextDateUrgency = computed<'urgent' | 'soon' | 'normal' | 'disposed' | 'stayed'>(() => {
    const matter = this.matter();
    const lifecycle = this.caseLifecycle();
    if ((this.hasTerminalLifecycle() || matter?.status === 'disposed') && !matter?.next_date) return 'disposed';
    if (lifecycle?.state === 'stayed' || matter?.status === 'stayed') return 'stayed';
    const days = this.daysUntilNextDate();
    if (days === null) return 'normal';
    if (days <= 3) return 'urgent';
    if (days <= 7) return 'soon';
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
      return this.heroListedDateValue(matter, display.date);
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
    return 'No date reported';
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
          return 'Court record lists this matter tomorrow. Prepare the file and check the cause list.';
        }
        return days !== null ? `Court record lists this matter in ${days} days.` : 'Next listing per court record.';
      case 'case_status':
        return display.hasStayedLifecycle || matter.status === 'stayed'
          ? 'Case stayed. Monitor for stay vacation or fresh listing.'
          : this.lifecycleDetail(lifecycle);
      case 'last_heard':
        return 'No next listed date is reported. Sync eCourts or check the cause list before relying.';
      case 'awaiting_listing':
        return 'No next listed or last hearing date is reported by the court provider.';
    }
  }

  private heroListedDateValue(matter: LegalMatter, listedDate: string | null): string {
    const providerPurpose = this.meaningfulPurpose(matter.current_purpose || matter.court_stage);
    const purpose = providerPurpose || this.latestMeaningfulHearingPurpose(listedDate);
    return purpose ? `${this.formatDate(listedDate)} (${purpose})` : this.formatDate(listedDate);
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
    if (this.hasSyncFailure(matter)) {
      return `Last known listed date was ${Math.abs(days)} day(s) ago. Last court check failed; retry before relying.`;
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
    if (matter?.sync_status === 'refresh_requested') return 'Refresh pending';
    if (matter && this.hasSyncFailure(matter)) return 'Check failed';
    if (!matter?.last_synced_at) return 'Never synced';
    const age = this.syncAgeDays(matter);
    if (age === 0) return 'Checked today';
    if (age === 1) return 'Checked yesterday';
    if (age < 7) return `Checked ${age}d ago`;
    return `${age}d old`;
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
  readonly canExtractObligations = computed(() =>
    !this.documentsLoading() && this.readyOrderDocumentIds().length > 0 && !this.isExtractingObligations()
  );
  readonly extractionReadinessMessage = computed(() => {
    if (this.documentsLoading()) {
      return 'Checking linked order PDFs before extraction.';
    }
    if (this.linkedOrderDocumentCount() === 0) {
      return 'Link at least one court order PDF to this matter before extraction.';
    }
    if (this.readyOrderDocumentCount() > 0) {
      return `${this.readyOrderDocumentCount()} processed order PDF(s) ready. Review original orders for completeness after extraction.`;
    }
    const documentsById = new Map(this.documents().map(document => [document.id, document]));
    const missing = this.linkedOrderDocumentIds().filter(documentId => !documentsById.has(documentId)).length;
    if (missing) {
      return `${missing} linked order PDF(s) are not visible in the loaded document set. Refresh documents or relink before extraction.`;
    }
    return 'Linked order PDF(s) are still processing. Try again after File Processing marks them processed.';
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
  readonly dismissedObligationCount = computed(() => this.dismissedObligations().length);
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
        return 'Case is disposed but still listed. Verify pending IA/application and prepare for that listing.';
      }
      return 'Case is disposed. Review post-disposal steps before closing.';
    }
    if (lifecycle?.state === 'active' && lifecycle.urgency === 'critical' && lifecycle.next_action) {
      return lifecycle.next_action;
    }
    if (this.hasSyncFailure(matter)) {
      return 'Last eCourts check failed. Retry before relying on court freshness.';
    }
    if (!matter.last_synced_at) {
      return 'Court data has not been checked yet. Sync before relying on this matter.';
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
      return `${unreviewedCount} new court direction(s) found. Review them before court.`;
    }
    if (days !== null && days < -180) {
      return 'Last known listed date is over 6 months old. Sync eCourts or check if the matter was disposed.';
    }
    if (days !== null && days <= 7 && days >= 0) {
      const obligationsWithoutProof = this.obligations().filter(
        o => this.canReviewObligation(o) === false &&
          (o.review_status === 'accepted' || o.review_status === 'verified') &&
          (!o.proof_document_ids || o.proof_document_ids.length === 0)
      );
      if (obligationsWithoutProof.length > 0) {
        return `Reply filing due in ${days} day(s). No proof linked.`;
      }
    }
    if (days !== null && days <= 1 && days >= 0 && !this.readinessPacket()) {
      return 'Matter is listed tomorrow. Generate a readiness packet now.';
    }
    if (days === null) {
      return 'No next listed date is in the court record. Sync eCourts or verify listing before relying.';
    }
    if (syncAge > 7) {
      return `Court data last checked ${syncAge} days ago. Sync before relying on this.`;
    }
    return 'Matter is up to date.';
  });
  readonly headerActionSentence = computed(() => {
    const sentence = this.actionSentence();
    return sentence === 'Matter is up to date.' ? '' : sentence;
  });
  readonly preparationActionHeading = computed(() =>
    this.hasTerminalLifecycle() ? 'What to verify next' : 'What to do before hearing'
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
    const hasMatterSourceDelta =
      matter?.summary_delta_status === 'has_delta' ||
      Number(matter?.pending_summary_delta_count || 0) > 0;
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
  readonly readinessUrgencyBanner = computed(() => {
    const days = this.daysUntilNextDate();
    if (days === null || days > 3 || days < 0) return null;
    const packet = this.readinessPacket();
    if (packet && !this.packetNeedsRegeneration()) return null;
    return `Hearing is in ${days} day(s). ${packet ? 'Readiness packet is stale.' : 'No readiness packet generated.'}`;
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
  readonly normalizedSourcePayload = computed<Record<string, unknown>>(() =>
    this.sourceSnapshot()?.normalized_payload ?? {}
  );
  readonly caseAtAGlanceSections = computed<CaseDiarySection[]>(() => {
    const matter = this.matter();
    if (!matter) {
      return [];
    }

    const courtItems: CaseDiaryItem[] = [
      this.diaryItem('Court', matter.court_name || '-', [
        matter.court_type ? this.courtTypeLabel(matter) : '',
        matter.court_stage ? this.titleCase(matter.court_stage) : '',
      ].filter(Boolean).join(' · ')),
      this.diaryItem('Before', this.judgeBenchLabel(matter)),
      this.diaryItem('Case no.', matter.case_number || '-', matter.cnr_number ? `CNR ${matter.cnr_number}` : ''),
      this.diaryItem('Under', this.legalProvisionLabel(matter)),
    ];

    const partyItems: CaseDiaryItem[] = [
      this.diaryItem('Your side', matter.client_name || '-', this.clientRoleLabel(matter)),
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

    const progressItems: CaseDiaryItem[] = [
      this.diaryItem('Stage', this.courtStageLabel(matter)),
      this.diaryItem('Hearings', this.hearingCountLabel(matter)),
      this.diaryItem('Orders', this.orderCountDisplayLabel(matter)),
      this.diaryItem('Duration', this.caseDurationLabel(matter)),
    ];

    return [
      { title: 'Court', items: courtItems },
      { title: 'Parties', items: partyItems },
      { title: 'Key dates', items: dateItems },
      { title: 'Progress', items: progressItems },
    ].map(section => ({
      ...section,
      items: section.items.filter(item => item.value && item.value !== '-'),
    })).filter(section => section.items.length);
  });
  readonly legalContextItems = computed<LegalContextItem[]>(() => {
    const payload = this.normalizedSourcePayload();
    const items: LegalContextItem[] = [];
    this.pushEvidenceItem(items, 'Applications / IAs', 'applications');
    this.pushEvidenceItem(items, 'Processes / service', 'process_events');
    this.pushEvidenceItem(items, 'Registry / defects', 'registry_defects', true);
    this.pushEvidenceItem(items, 'Connected matters', 'connected_matters');
    this.pushEvidenceItem(items, 'Lower court context', 'lower_court_context');
    this.pushEvidenceItem(items, 'Caveats', 'caveats', true);
    this.pushEvidenceItem(items, 'Cause list entries', 'cause_list_entries');
    this.pushEvidenceItem(items, 'Notices', 'notices');
    this.pushEvidenceItem(items, 'Filed documents', 'filed_documents');

    const criminalContext = this.asRecord(payload['criminal_context']);
    const criminalRecord = this.asRecord(criminalContext['record']);
    if (Object.keys(criminalRecord).length) {
      items.push({
        label: 'Criminal context',
        value: 'FIR / police record present',
        detail: this.recordPreview(criminalRecord),
      });
    }
    return items;
  });
  readonly caseOriginItems = computed<CaseOriginItem[]>(() => {
    const matter = this.matter();
    if (!matter) {
      return [];
    }
    const payload = this.normalizedSourcePayload();
    const lowerCourts = this.asArray(payload['lower_court_context']);
    const connectedMatters = this.asArray(payload['connected_matters']);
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
    if (lowerCourts.length) {
      const first = this.asRecord(lowerCourts[0]);
      items.push({
        label: 'Came from',
        value: this.asString(first['court_name']) || this.recordPreview(this.asRecord(first['record'])) || 'Lower court record',
        detail: [
          this.asString(first['case_number']),
          this.asString(first['decision_date']) ? `decided ${this.formatDate(this.asString(first['decision_date']))}` : '',
          this.asString(first['outcome']),
        ].filter(Boolean).join(' · '),
      });
    }
    if (connectedMatters.length) {
      const first = this.asRecord(connectedMatters[0]);
      const count = this.countLabel(connectedMatters.length, 'connected matter') || 'Connected matter';
      items.push({
        label: 'Related matters',
        value: count,
        detail: this.asString(first['case_number']) || this.recordPreview(this.asRecord(first['record'])),
      });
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
    const snapshot = this.sourceSnapshot();
    const obligations = this.obligations()
      .filter(obligation => obligation.action_type === 'imported_order_review' || Boolean(obligation.source_order_id));

    // Build a lookup of live obligation status by source_order_id
    const liveStatusByOrderId = new Map<string, { pdfStatus: string; documentId: string }>();
    for (const obligation of obligations) {
      const orderId = obligation.source_order_id;
      if (orderId) {
        liveStatusByOrderId.set(orderId, {
          pdfStatus: obligation.source_order_pdf_status || '',
          documentId: obligation.source_order_document_id || '',
        });
      }
    }

    // Prefer snapshot orders (richer metadata) but merge live status from obligations
    const snapshotOrders = snapshot
      ? this.asArray(snapshot.normalized_payload['orders'])
        .map((order, index) => this.toCourtOrderRecord(order, index, liveStatusByOrderId))
        .filter((order): order is CourtOrderRecord => Boolean(order))
      : [];

    if (snapshotOrders.length) {
      return snapshotOrders;
    }

    // Fallback: use obligations directly when no snapshot is available
    return obligations
      .map((obligation, index) => this.toCourtOrderRecordFromObligation(obligation, index))
      .filter((order): order is CourtOrderRecord => Boolean(order));
  });
  readonly readinessWarnings = computed(() => {
    const packet = this.readinessPacket();
    if (!packet) {
      return [];
    }
    return this.uniqueStrings([
      ...packet.staleness_warnings.map(warning => this.humanReadinessWarning(`staleness:${warning}`)),
      ...packet.warnings.map(warning => this.humanReadinessWarning(warning)),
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
        this.documents.set(documents);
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
    this.documentSearch.set(order.searchText);
    this.toast.info({
      title: 'Link order document',
      message: `Search filtered for "${order.searchText}". Select the PDF and set its role to Order to enable AI analysis.`,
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

  onDocumentToggle(documentId: string, event: Event): void {
    const target = event.target instanceof HTMLInputElement ? event.target : null;
    this.toggleDocument(documentId, target?.checked ?? false);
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

  checkForUpdates(): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }

    this.store.checkForUpdates(matter.matter_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        this.hydrateDocumentLinks(result.matter);
        this.store.loadMatterWorkflows(matter.matter_id);
        if (result.status === 'no_cnr') {
          this.toast.info({
            title: 'CNR needed',
            message: result.message || 'Add a CNR before checking court updates.',
          });
          return;
        }
        if (result.status === 'provider_unavailable') {
          this.toast.warning({
            title: 'Court check unavailable',
            message: result.message || 'Provider refresh is unavailable. Last successful court check is still shown on the matter.',
          });
          return;
        }
        if (result.status === 'refresh_requested' || result.status === 'refreshing') {
          this.toast.info({
            title: 'Court refresh started',
            message: result.message || 'Court record is being refreshed. Try again in 10-30 seconds.',
          });
          return;
        }
        if (result.status === 'refresh_timeout' || result.status === 'not_found_after_refresh') {
          this.toast.warning({
            title: 'Court refresh checked',
            message: result.message || 'Fresh court record is not available yet.',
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
          title: 'Readiness packet ready',
          message: 'Core checklist is ready. AI is checking linked orders now.',
        });
        this.store.augmentReadinessPacket(matter.matter_id, packet.packet_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: augmented => {
            if (augmented.ai_sections_included) {
              this.toast.success({
                title: 'AI readiness added',
                message: 'Sourced augmentation sections were added for review.',
              });
              return;
            }
            this.toast.info({
              title: 'AI check completed',
              message: augmented.degraded_reason || 'No sourced AI sections were added.',
            });
          },
          error: () => {
            this.toast.info({
              title: 'AI check unavailable',
              message: 'The source-checkable packet is still ready to use.',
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
        if (status === 'queued' || status === 'pending' || refresh.refresh_status === 'queued' || refresh.refresh_status === 'pending') {
          this.toast.info({
            title: 'Brief refresh started',
            message: 'Matter intelligence will update when the source-backed refresh completes.',
          });
          return;
        }
        if (refresh.refresh_mode === 'no_new_sources') {
          this.toast.info({
            title: 'Brief already current',
            message: 'No new source material was found for this matter.',
          });
          return;
        }
        this.toast.success({
          title: 'Brief updated',
          message: 'Matter intelligence has been refreshed from the latest available sources.',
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
      this.toast.info({ title: 'Nothing to copy', message: 'Prepare the hearing brief first.' });
      return;
    }

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => this.toast.success({ title: 'Brief copied', message: 'Plain text is ready to paste into WhatsApp or SMS.' }),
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

  pdfAvailableCount(): number {
    return this.courtOrderRecords().filter(o => o.orderUrl || (o.pdfStatus === 'downloaded' && o.linkedDocumentId)).length;
  }

  formatReviewStatus(status: string): string {
    const normalized = (status || '').toLowerCase();
    if (['', 'needs_review', 'unreviewed'].includes(normalized)) {
      return 'Awaiting your review';
    }
    if (['accepted', 'verified', 'approved', 'reviewed', 'edited'].includes(normalized)) {
      return 'Confirmed direction';
    }
    if (['dismissed', 'rejected', 'ignored'].includes(normalized)) {
      return 'Marked not applicable';
    }
    if (normalized === 'cannot_determine') {
      return 'Needs careful review';
    }
    if (normalized === 'done') {
      return 'Completed';
    }
    return status;
  }

  obligationUrgencyClass(obligation: LegalObligation): string {
    if (this.isOpponentObligation(obligation)) {
      return 'opponent-side';
    }
    if (this.isOverdueOpenObligation(obligation)) {
      return 'unreviewed-overdue';
    }
    if (!this.canReviewObligation(obligation)) {
      if (obligation.status === 'dismissed' || obligation.review_status === 'dismissed') {
        return 'dismissed';
      }
      return 'reviewed';
    }
    const dueDate = obligation.due_date;
    if (!dueDate) return 'unreviewed-no-urgency';
    const today = this.todayIso();
    if (dueDate < today) return 'unreviewed-overdue';
    const target = new Date(`${dueDate}T00:00:00`).getTime();
    const todayMs = new Date(`${today}T00:00:00`).getTime();
    const days = Math.round((target - todayMs) / 86_400_000);
    if (days <= 7) return 'unreviewed-soon';
    return 'unreviewed-no-urgency';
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
    if (relevance === 'opponent_side') return "Opponent's direction";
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
    if (this.isDueWithinDays(obligation, 7) && this.isOpenVerifiedObligation(obligation)) return 20;
    if (this.canReviewObligation(obligation) && obligation.is_obligation !== false) return 30;
    if (this.isOpenVerifiedObligation(obligation) && obligation.due_date) return 40;
    if (this.isOpenVerifiedObligation(obligation)) return 50;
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

  private latestMeaningfulHearingPurpose(nextDate: string | null | undefined): string | null {
    const events = [...this.timeline()].reverse();
    const matchedEvent = events.find(event => event.next_hearing_date === nextDate) ?? events[0];
    if (!matchedEvent) return null;
    return this.meaningfulPurpose(matchedEvent.title) || this.meaningfulPurpose(matchedEvent.description);
  }

  private meaningfulPurpose(value: string | null | undefined): string | null {
    const text = (value || '').trim();
    if (!text) return null;
    const normalized = text.toLowerCase();
    if (!['hearing', 'court hearing', 'notice', 'order', 'orders'].includes(normalized) && text.length <= 40) {
      return this.titleCase(text);
    }
    const match = normalized.match(/\bfor\s+(arguments?|evidence|orders?|steps|compliance|filing|reply|counter|written statement|ws|cross[-\s]?examination|chief[-\s]?examination)\b/);
    if (!match?.[1]) return null;
    const label = match[1].replace(/\s+/g, ' ');
    return label === 'ws' ? 'Written statement' : this.titleCase(label);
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
    this.showDeleteConfirm.set(false);
    this.showHearingCapture.set(false);
    this.showSourceSnapshot.set(false);
    this.showReadinessDetail.set(false);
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
          title: 'Direction restored',
          message: 'The candidate is back in the review list.',
        });
      },
      error: () => {
        this.toast.error({ title: 'Could not restore direction', message: 'Please try again.' });
      },
    });
  }

  extractDirectionsFromOrders(forceRerun = false): void {
    const matter = this.matter();
    const linkedDocumentIds = this.linkedOrderDocumentIds();
    const documentIds = this.readyOrderDocumentIds();
    if (!matter) {
      return;
    }
    if (this.blockPlanLockedMatter(matter)) {
      return;
    }
    if (!linkedDocumentIds.length) {
      this.toast.info({
        title: 'Link an order PDF first',
        message: 'Upload or link at least one court order PDF before extracting directions.',
      });
      return;
    }
    if (!documentIds.length) {
      this.toast.info({
        title: 'Order PDFs still processing',
        message: 'Extraction starts only after File Processing marks the linked order PDFs as processed.',
      });
      return;
    }

    this.store.extractObligations(matter.matter_id, {
      document_ids: documentIds,
      force_rerun: forceRerun,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: run => {
        if (run.status === 'failed') {
          this.toast.error({
            title: 'Extraction failed',
            message: run.degraded_reason || 'No directions were saved. Try again after the documents are ready.',
          });
          return;
        }
        this.activeTab.set('obligations');
        const coverage = this.extractionCoverageLabel(run);
        this.toast.success({
          title: run.candidates_accepted > 0 ? 'Directions ready for review' : 'No directions found',
          message: run.candidates_accepted > 0
            ? `${run.candidates_accepted} candidate direction(s) found. ${coverage} Review the original order before relying.`
            : `No party directions found in the analyzed source. ${coverage} Review the original order for completeness.`,
        });
      },
      error: error => {
        this.toast.error({
          title: 'Could not extract directions',
          message: this.apiErrorMessage(error, 'Check that the order PDFs finished processing, then try again.'),
        });
      },
    });
  }

  private apiErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      return this.errorBodyMessage(error.error) || error.statusText || fallback;
    }
    return fallback;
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

  private extractionCoverageLabel(run: { source_coverage?: Record<string, unknown> | null }): string {
    const coverage = run.source_coverage;
    if (!coverage) {
      return 'Coverage unknown.';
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
    return 'Coverage unknown.';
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
      this.toast.error({ title: 'Direction text required', message: 'Add the corrected direction before saving.' });
      return;
    }
    this.reviewObligation(obligation, 'edited', { description });
  }

  canReviewObligation(obligation: LegalObligation): boolean {
    const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
    return ['', 'needs_review', 'unreviewed', 'cannot_determine'].includes(reviewStatus);
  }

  private isOpenVerifiedObligation(obligation: LegalObligation): boolean {
    const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
    const lifecycleStatus = (obligation.lifecycle_status || 'open').toLowerCase();
    return ['verified', 'edited', 'accepted'].includes(reviewStatus)
      && ['open', 'in_progress'].includes(lifecycleStatus);
  }

  private isOverdueOpenObligation(obligation: LegalObligation): boolean {
    if (!this.isOpenVerifiedObligation(obligation) || !obligation.due_date) {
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
          title: decision === 'dismiss' ? 'Marked not applicable' : 'Direction confirmed',
          message: decision !== 'dismiss'
            ? `Direction confirmed. ${remaining > 0 ? remaining + ' remaining to review.' : 'All reviewed.'}`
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

  isLinked(documentId: string): boolean {
    return this.linkedDocumentIds().has(documentId);
  }

  documentRole(documentId: string): LegalMatterDocumentRole {
    return this.documentRoles()[documentId] ?? 'other';
  }

  documentRoleLabel(role: LegalMatterDocumentRole | string | null | undefined): string {
    return labelForOption(DOCUMENT_ROLE_OPTIONS, role ?? 'other') || 'Other';
  }

  isMatterDocumentReady(document: MatterDocument): boolean {
    return this.isProcessedDocumentStatus(document.status);
  }

  matterDocumentStatusLabel(document: MatterDocument): string {
    const normalized = String(document.status || '').trim().toLowerCase();
    if (this.isMatterDocumentReady(document)) return 'Ready';
    if (['uploaded', 'processing', 'queued', 'pending'].includes(normalized)) return 'Processing';
    if (['failed', 'error'].includes(normalized)) return 'Needs attention';
    return 'Unknown';
  }

  matterDocumentStatusClass(document: MatterDocument): string {
    const normalized = String(document.status || '').trim().toLowerCase();
    if (this.isMatterDocumentReady(document)) return 'border-emerald-100 bg-emerald-50 text-emerald-700';
    if (['uploaded', 'processing', 'queued', 'pending'].includes(normalized)) return 'border-amber-100 bg-amber-50 text-amber-700';
    return 'border-rose-100 bg-rose-50 text-rose-700';
  }

  matterDocumentIssue(document: MatterDocument): string {
    return readableDocumentIssue(document.processingError, document.name);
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

  courtStageLabel(matter: LegalMatter): string {
    return matter.current_purpose || matter.court_stage || '-';
  }

  courtPurposeLabel(matter: LegalMatter): string {
    return matter.current_purpose || matter.court_stage || '';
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
    const purpose = display.dateField === 'next_date' ? this.courtPurposeLabel(matter) : '';
    const staleHint = display.listedDeltaDays !== null && display.listedDeltaDays < 0
      ? 'Already passed; verify latest cause list or registry update.'
      : '';
    return this.diaryItem(
      display.label,
      this.formatDate(display.date),
      [purpose, staleHint].filter(Boolean).join(' · '),
    );
  }

  private judgeBenchLabel(matter: LegalMatter): string {
    const courtContext = this.asRecord(this.normalizedSourcePayload()['court_context']);
    return [
      this.listOrDash(matter.judges),
      this.asString(courtContext['bench_type_label']) || this.asString(courtContext['bench_type']),
      this.asString(courtContext['bench_name']),
    ].filter(value => value && value !== '-').join(' · ') || '-';
  }

  private legalProvisionLabel(matter: LegalMatter): string {
    const provisionRecords = this.asArray(this.normalizedSourcePayload()['legal_provisions'])
      .map(item => this.asRecord(item))
      .map(item => this.asString(item['raw_text']) || [
        this.asString(item['act_name']),
        this.asString(item['provision_reference']),
      ].filter(Boolean).join(' '))
      .filter(Boolean);
    const provisionLabel = this.listOrDash(matter.acts_sections?.length ? matter.acts_sections : provisionRecords);
    return provisionLabel !== '-'
      ? provisionLabel
      : matter.case_type_full || matter.case_type || '-';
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

  private hearingCountLabel(matter: LegalMatter): string {
    if (typeof matter.hearing_count === 'number' && matter.hearing_count > 0) {
      return this.countLabel(matter.hearing_count, 'hearing') || '-';
    }
    return this.countLabel(this.timeline().length, 'hearing') || '-';
  }

  private orderCountDisplayLabel(matter: LegalMatter): string {
    if (typeof matter.order_count === 'number') {
      return matter.order_count === 0
        ? 'No court orders'
        : this.countLabel(matter.order_count, 'order') || '-';
    }
    const count = this.courtOrderRecords().length;
    return this.countLabel(count, 'order') || '-';
  }

  private caseDurationLabel(matter: LegalMatter): string {
    if (typeof matter.case_duration_days !== 'number' || matter.case_duration_days <= 0) {
      return '-';
    }
    if (matter.case_duration_days >= 365) {
      const years = Math.floor(matter.case_duration_days / 365);
      const remainingDays = matter.case_duration_days % 365;
      return remainingDays
        ? `${years} year${years === 1 ? '' : 's'} ${remainingDays} days`
        : `${years} year${years === 1 ? '' : 's'}`;
    }
    return `${matter.case_duration_days} days`;
  }

  private pushEvidenceItem(items: LegalContextItem[], label: string, payloadKey: string, attention = false): void {
    const records = this.asArray(this.normalizedSourcePayload()[payloadKey]);
    if (!records.length) {
      return;
    }
    const count = this.countLabel(records.length, this.evidenceSingularLabel(payloadKey)) || `${records.length} record(s)`;
    items.push({
      label,
      value: count,
      detail: this.evidenceRecordSummary(records[0]),
      attention,
    });
  }

  private evidenceSingularLabel(payloadKey: string): string {
    const labels: Record<string, string> = {
      applications: 'application',
      process_events: 'process entry',
      registry_defects: 'registry item',
      connected_matters: 'connected matter',
      lower_court_context: 'lower court record',
      caveats: 'caveat',
      cause_list_entries: 'cause list entry',
      notices: 'notice',
      filed_documents: 'filed document',
    };
    return labels[payloadKey] ?? 'record';
  }

  private evidenceRecordSummary(value: unknown): string {
    const record = this.asRecord(value);
    const nested = this.asRecord(record['record']);
    return this.recordPreview(record) || this.recordPreview(nested) || this.asString(record['source_text']);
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

  latestCourtBusinessLine(matter: LegalMatter): string | null {
    const businessText = (matter.last_business_text || '').trim();
    if (!businessText) {
      return null;
    }
    const prefix = matter.last_hearing_date ? `${this.formatDate(matter.last_hearing_date)} - ` : '';
    return `${prefix}${businessText}`;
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

  relativeDateLabel(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return 'No date';
    }
    const days = courtDateDeltaDays(dateValue);
    if (days === null) {
      return dateValue;
    }
    if (days < -1) {
      return `${Math.abs(days)} days overdue`;
    }
    if (days === -1) {
      return 'Yesterday';
    }
    if (days === 0) {
      return 'Today';
    }
    if (days === 1) {
      return 'Tomorrow';
    }
    if (days <= 7) {
      return `In ${days} days`;
    }
    return this.formatDate(dateValue);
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
      return 'from hearing note';
    }
    if (normalized.includes('manual') || normalized.includes('user')) {
      return 'your entry';
    }
    if (normalized.includes('ecourts') || normalized.includes('provider')) {
      return 'from eCourts';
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
      return 'Refresh pending';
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
      return 'Court data refresh is in progress. Check again in 10-30 seconds.';
    }
    if (this.hasSyncFailure(matter)) {
      return 'Provider refresh did not complete. Try again before relying on readiness facts.';
    }
    if (!matter.last_synced_at) {
      return 'Run a court check before hearing preparation.';
    }
    const ageDays = this.syncAgeDays(matter);
    if (!Number.isFinite(ageDays)) {
      return 'Refresh before relying on readiness facts.';
    }
    if (ageDays >= 7) {
      return 'Refresh before relying on hearing prep.';
    }
    if (ageDays >= 3) {
      return 'Court data is aging. Refresh if a hearing is close.';
    }
    return 'Court sync is fresh enough for this packet.';
  }

  showCourtSyncNotice(matter: LegalMatter): boolean {
    return (
      matter.sync_status === 'refresh_requested' ||
      this.hasSyncFailure(matter) ||
      !matter.last_synced_at ||
      this.syncAgeDays(matter) >= 3
    );
  }

  courtSyncClass(matter: LegalMatter): string {
    if (matter.sync_status === 'refresh_requested') {
      return 'border-gray-200 bg-gray-50 text-gray-700';
    }
    if (this.hasSyncFailure(matter)) {
      return 'border-rose-200 bg-rose-50 text-rose-800';
    }
    if (!matter.last_synced_at || this.syncAgeDays(matter) >= 7) {
      return 'border-amber-200 bg-amber-50 text-amber-800';
    }
    if (this.syncAgeDays(matter) >= 3) {
      return 'border-gray-200 bg-gray-50 text-gray-700';
    }
    return 'border-gray-200 bg-gray-50 text-gray-700';
  }

  formatJson(value: unknown): string {
    return JSON.stringify(value ?? {}, null, 2);
  }

  readinessGeneratedLabel(packet: LegalReadinessPacket): string {
    return [
      this.formatDateTime(packet.generated_at),
      this.orderCountLabel(this.readyOrderDocumentCount()),
      `${this.timeline().length} court events`,
    ].filter(Boolean).join(' · ');
  }

  readinessItemRows(item: Record<string, unknown>): { label: string; value: string }[] {
    const priority = [
      'label',
      'value',
      'date',
      'event_date',
      'status',
      'days_until',
      'hearing_note',
      'note_directions',
      'note_document_ids',
      'description',
      'title',
      'filename',
      'role',
      'document_id',
      'proof_document_ids',
      'sync_status',
      'last_checked_at',
      'message',
      'field',
      'source_ref',
    ];
    return Object.entries(item)
      .filter(([, value]) => value !== null && value !== undefined && value !== '')
      .sort(([left], [right]) => {
        const leftIndex = priority.indexOf(left);
        const rightIndex = priority.indexOf(right);
        return (leftIndex === -1 ? priority.length : leftIndex) - (rightIndex === -1 ? priority.length : rightIndex);
      })
      .slice(0, 6)
      .map(([key, value]) => ({
        label: this.titleCase(key),
        value: key === 'source_ref' ? this.humanSourceRef(this.asString(value)) : this.formatReadinessValue(value),
      }));
  }

  readinessAuditItemTitle(item: Record<string, unknown>): string {
    const record = this.asRecord(item);
    const label = this.asString(record['label']);
    const value = this.asString(record['value']);
    if (label && value) {
      return `${label}: ${this.formatReadinessValue(value)}`;
    }

    const titleKeys = [
      'title',
      'description',
      'message',
      'hearing_note',
      'filename',
      'event',
      'sync_status',
      'role_label',
      'status',
    ];
    for (const key of titleKeys) {
      const text = this.asString(record[key]);
      if (text) {
        return key === 'status' ? this.titleCase(text) : text;
      }
    }

    const firstDisplayRow = this.readinessAuditItemRows(item)[0];
    return firstDisplayRow?.value || 'Detail';
  }

  isReadableReadinessAuditItem(item: Record<string, unknown>): boolean {
    return this.readinessAuditItemTitle(item) !== 'Detail' || this.readinessAuditItemRows(item).length > 0;
  }

  readinessAuditItemRows(item: Record<string, unknown>): { label: string; value: string }[] {
    const record = this.asRecord(item);
    const hiddenKeys = new Set([
      '_id',
      'id',
      'event_id',
      'matter_id',
      'business_id',
      'obligation_id',
      'action_id',
      'document_id',
      'project_id',
      'source_snapshot_id',
      'last_refresh_snapshot_id',
      'extraction_run_id',
      'tool_slug',
      'source_model',
      'prompt_version',
      'trust_state',
      'created_at',
      'updated_at',
      'is_active',
      'field',
      'has_proof',
      'role_label',
    ]);
    const primaryKeys = new Set([
      'label',
      'value',
      'title',
      'description',
      'message',
      'hearing_note',
      'filename',
    ]);
    const priority = [
      'event_date',
      'date',
      'due_date',
      'last_checked_at',
      'sync_status',
      'status',
      'role',
      'role_label',
      'party',
      'review_status',
      'lifecycle_status',
      'parsed_available',
      'has_proof',
      'proof_document_ids',
      'note_directions',
      'note_document_ids',
      'linked_document_ids',
      'source_document_ids',
      'source_ref',
      'source_refs',
      'field',
      'count',
    ];

    return Object.entries(record)
      .filter(([key, value]) => this.isReadableReadinessAuditValue(key, value, hiddenKeys, primaryKeys))
      .sort(([left], [right]) => {
        const leftIndex = priority.indexOf(left);
        const rightIndex = priority.indexOf(right);
        return (leftIndex === -1 ? priority.length : leftIndex) - (rightIndex === -1 ? priority.length : rightIndex);
      })
      .slice(0, 5)
      .map(([key, value]) => ({
        label: this.readinessAuditLabel(key),
        value: this.readinessAuditValue(key, value),
      }));
  }

  formatReadinessValue(value: unknown): string {
    if (value === null || value === undefined || value === '') {
      return '-';
    }
    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }
    if (Array.isArray(value)) {
      return value.length ? value.map(item => this.formatReadinessValue(item)).join(', ') : '-';
    }
    if (typeof value === 'object') {
      return JSON.stringify(value);
    }
    return String(value);
  }

  lawyerTrustStateLabel(trustState: string | null | undefined): string {
    if (trustState === 'provider_verified' || trustState === 'verified') {
      return 'Verified from court record';
    }
    if (trustState === 'user_verified' || trustState === 'manual') {
      return 'Your verified input';
    }
    if (trustState === 'ai_inferred' || trustState === 'unreviewed' || trustState === 'ai_extracted_needs_review') {
      return 'AI analysis - verify before relying';
    }
    if (trustState === 'cannot_determine') {
      return 'Not found in linked sources';
    }
    if (trustState === 'conflicting_sources') {
      return 'Conflicting sources';
    }
    if (trustState === 'stale') {
      return 'Needs refresh';
    }
    return 'Needs your review';
  }

  sourceTypeLabel(source: LegalReadinessSource): string {
    return this.titleCase(source.source_type);
  }

  sourceProviderLabel(provider: string | null | undefined): string {
    const normalized = String(provider || '').toLowerCase();
    if (normalized === 'ecourts_india') {
      return 'eCourts India';
    }
    return this.titleCase(provider);
  }

  private readinessAuditLabel(key: string): string {
    const labels: Record<string, string> = {
      event_date: 'Date',
      due_date: 'Due date',
      last_checked_at: 'Last checked',
      sync_status: 'Court sync',
      review_status: 'Review',
      lifecycle_status: 'Progress',
      parsed_available: 'Analyzed',
      has_proof: 'Proof',
      proof_document_ids: 'Proof',
      note_directions: 'Direction note',
      note_document_ids: 'Note files',
      linked_document_ids: 'Linked files',
      source_document_ids: 'Source files',
      source_ref: 'Source',
      source_refs: 'Source',
      role_label: 'Role',
    };
    return labels[key] ?? this.titleCase(key);
  }

  private humanReadinessWarning(warning: string): string {
    const raw = String(warning || '').trim();
    const lower = raw.toLowerCase();
    if (!raw) {
      return '';
    }
    if (lower.startsWith('staleness:')) {
      return `Review freshness: ${raw.replace(/^staleness:/i, '').trim()}`;
    }
    if (lower.includes('candidate lacks enough certainty') || lower.includes('source evidence')) {
      return 'One AI preparation item needs your review before relying on it.';
    }
    const aiReviewMatch = raw.match(/(\d+)\s+rejected\s+and\s+(\d+)\s+downgraded/i);
    if (aiReviewMatch) {
      const rejected = Number(aiReviewMatch[1]);
      const downgraded = Number(aiReviewMatch[2]);
      if (rejected || downgraded) {
        const reviewCopy = `${downgraded} AI preparation item${downgraded === 1 ? '' : 's'} ${downgraded === 1 ? 'needs' : 'need'} review`;
        return `${reviewCopy}; ${rejected} could not be used.`;
      }
    }
    return this.toShortSentence(raw);
  }

  private readinessAuditValue(key: string, value: unknown): string {
    if (key === 'source_ref') {
      return this.humanSourceRef(this.asString(value));
    }
    if (key === 'source_refs' && Array.isArray(value)) {
      const sources = value
        .map(source => this.humanSourceRef(this.asString(source)))
        .filter(Boolean);
      return sources.length ? this.uniqueStrings(sources).join(', ') : 'Linked source';
    }
    if (['event_date', 'date', 'due_date'].includes(key)) {
      return this.formatAuditDate(this.asString(value));
    }
    if (key === 'last_checked_at') {
      return this.formatDateTime(this.asString(value));
    }
    if (key === 'proof_document_ids') {
      return Array.isArray(value) && value.length ? 'Proof linked' : 'No proof linked';
    }
    if (['note_document_ids', 'linked_document_ids', 'source_document_ids'].includes(key)) {
      const count = Array.isArray(value) ? value.length : 0;
      return count ? `${count} file${count === 1 ? '' : 's'}` : '-';
    }
    if (['sync_status', 'review_status', 'lifecycle_status', 'role', 'status', 'field'].includes(key)) {
      return this.titleCase(this.formatReadinessValue(value));
    }
    return this.formatReadinessValue(value);
  }

  private isReadableReadinessAuditValue(
    key: string,
    value: unknown,
    hiddenKeys: Set<string>,
    primaryKeys: Set<string>
  ): boolean {
    if (hiddenKeys.has(key) || primaryKeys.has(key)) {
      return false;
    }
    if (value === null || value === undefined || value === '') {
      return false;
    }
    if (Array.isArray(value) && value.length === 0) {
      return false;
    }
    if (['event_date', 'date', 'due_date'].includes(key)) {
      const raw = this.asString(value).trim();
      return Boolean(raw && raw !== '-' && this.formatAuditDate(raw) !== '-');
    }
    return true;
  }

  private formatAuditDate(value: string): string {
    const raw = String(value || '').trim();
    if (!raw || raw === '-') {
      return '-';
    }
    const date = new Date(`${raw}T00:00:00`);
    if (Number.isNaN(date.getTime())) {
      return raw;
    }
    return this.formatDate(raw);
  }

  humanSourceRef(sourceRef: string | null | undefined): string {
    const raw = String(sourceRef || '').trim();
    if (!raw) {
      return 'Linked source';
    }
    const pageMatch = raw.match(/page\s*(\d+)/i);
    if (raw.startsWith('doc_') || raw.toLowerCase().includes('order paragraph')) {
      return pageMatch ? `Order PDF, page ${pageMatch[1]}` : 'Order PDF';
    }
    const timelineMatch = raw.match(/business_on_date:(\d{4}-\d{2}-\d{2})/);
    if (timelineMatch) {
      return `Court timeline, ${this.formatDate(timelineMatch[1])}`;
    }
    if (raw.startsWith('orders[')) {
      return 'Imported order record';
    }
    if (raw.startsWith('document:')) {
      return 'Uploaded document';
    }
    if (raw.startsWith('matter:')) {
      return 'Matter record';
    }
    if (raw.startsWith('refresh:')) {
      return 'Court sync record';
    }
    return raw.length > 54 ? `${raw.slice(0, 51)}...` : raw;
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
      actions.push('Sync eCourts before relying on this brief.');
    }
    return this.uniqueStrings(actions);
  }

  private actionablePreparationWarnings(packet: LegalReadinessPacket): string[] {
    const matter = this.matter();
    const warnings: PreparationWarning[] = [];
    const addWarning = (message: string, priority: number): void => {
      warnings.push({ message, priority });
    };
    if (this.packetNeedsRegeneration()) {
      addWarning('New matter activity exists. Regenerate before relying.', 0);
    }
    const overdueObligation = this.obligations().find(obligation => this.isOverdueOpenObligation(obligation));
    if (overdueObligation) {
      addWarning(`Overdue verified obligation: ${this.toShortSentence(overdueObligation.description)}`, 1);
    }
    if (matter && this.hasSyncFailure(matter)) {
      addWarning('Last eCourts check failed. Retry before relying on court freshness.', 2);
    }
    const days = this.daysUntilNextDate();
    if (!this.hasTerminalLifecycle() && days !== null && days < -180) {
      addWarning('Last known listed date was over 6 months ago. Court record may be stale or disposed.', 2);
    }
    if (!this.hasTerminalLifecycle() && !matter?.next_date) {
      addWarning('No next listed date found in court record.', 4);
    }
    if (matter && !this.hasSyncFailure(matter) && this.syncAgeDays(matter) >= 7) {
      addWarning(`Court data has not been checked in ${this.syncAgeDays(matter)} days.`, 5);
    }
    if (this.linkedOrderDocumentCount() === 0) {
      addWarning('No court order PDF is linked for AI preparation.', 6);
    } else if (this.readyOrderDocumentCount() < this.linkedOrderDocumentCount()) {
      addWarning('Some linked order PDFs are still processing.', 4);
    }

    const upcomingProofGap = this.obligations().find(obligation => {
      if (!obligation.due_date || obligation.proof_document_ids?.length) {
        return false;
      }
      const dueMs = new Date(`${obligation.due_date}T00:00:00`).getTime();
      if (Number.isNaN(dueMs)) {
        return false;
      }
      const days = Math.ceil((dueMs - Date.now()) / 86_400_000);
      return days >= 0 && days <= 14;
    });
    if (upcomingProofGap) {
      addWarning(`Proof not linked for: ${this.toShortSentence(upcomingProofGap.description)}`, 3);
    }

    if (packet.degradation_level === 'full') {
      addWarning('AI analysis unavailable for this preparation.', 7);
    }
    return this.uniqueStrings(
      warnings
        .sort((left, right) => left.priority - right.priority)
        .map(warning => warning.message)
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
    return sources.length ? `Verified from: ${sources.join(', ')}.` : 'Verified from linked matter record.';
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
    add(events.find(event => this.isDisposalEvent(event) || event.importance === 'critical'));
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
      this.toast.success({ title: 'Brief copied', message: 'Plain text is ready to paste into WhatsApp or SMS.' });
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

  sourceSnapshotSummary(snapshot: LegalMatterSourceSnapshot): SourceSnapshotSummary {
    const payload = snapshot.normalized_payload ?? {};
    const matter = this.asRecord(payload['matter']);
    const petitioners = this.asStringArray(matter['petitioners']);
    const respondents = this.asStringArray(matter['respondents']);
    const courtName = this.asString(matter['court_name']) || 'Court not available';
    const status = this.asString(matter['status']);
    const stage = this.asString(matter['current_purpose']) || this.asString(matter['court_stage']) || this.asString(matter['stage']);

    return {
      title: this.asString(matter['title']) || this.matter()?.title || 'Imported matter',
      courtLine: [courtName, status, stage].filter(Boolean).join(' · '),
      partiesLine: [petitioners[0], respondents[0]].filter(Boolean).join(' vs ') || '-',
      snapshotKind: this.sourceSnapshotKindLabel(snapshot),
      cnrNumber: this.asString(matter['cnr_number']) || '-',
      caseNumber: this.asString(matter['case_number']) || '-',
      filingNumber: this.asString(matter['filing_number']) || '-',
      nextDate: this.asString(matter['next_date']) || '',
      filingDate: this.asString(matter['filing_date']) || '',
      limitationDate: this.asString(matter['limitation_date']) || '',
      timelineCount: this.asArray(payload['timeline_events']).length,
      orderCount: this.asArray(payload['orders']).length,
      obligationCount: this.asArray(payload['obligation_candidates']).length,
      changeSignalCount: this.asArray(payload['change_signals']).length,
      trustState: this.asString(matter['trust_state']) || 'ai_extracted_needs_review',
    };
  }

  sourceSnapshotKindLabel(snapshot: LegalMatterSourceSnapshot): string {
    const requestKind = String(snapshot.request_kind || '').toLowerCase();
    if (requestKind.includes('refresh')) {
      return 'Latest court check';
    }
    if (requestKind.includes('search')) {
      return 'Search result';
    }
    return 'Import baseline';
  }

  private toCourtOrderRecord(
    order: unknown,
    index: number,
    liveStatusByOrderId?: Map<string, { pdfStatus: string; documentId: string }>
  ): CourtOrderRecord | null {
    const record = this.asRecord(order) as Partial<LegalCourtOrderDraft> & Record<string, unknown>;
    const orderDate = this.asString(record.order_date);
    const filename = this.asString(record.filename);
    const orderId = this.asString(record.order_id);
    const rawTitle = this.asString(record.title);

    // Build the display filename the same way the backend does:
    // date-prefixed provider filename, e.g. "2023-05-04_order-1.pdf"
    const displayFilename = filename
      ? (orderDate && !filename.startsWith(orderDate) ? `${orderDate.slice(0, 10)}_${filename}` : filename)
      : null;

    // Title: prefer readable title, then display filename, then generic
    const title = rawTitle || displayFilename || `Court order ${index + 1}`;
    // Subtitle: date + display filename for consistency with project documents
    const subtitle = [orderDate ? this.formatDate(orderDate) : '', displayFilename || filename]
      .filter(Boolean)
      .join(' · ') || 'Order metadata from court data';
    // Search text: use display filename since that's what appears in the project documents
    const searchText = displayFilename || filename || '';

    const recordId = orderId || filename || String(index);

    // Merge live status from obligations (current truth) over snapshot metadata (stale)
    const liveStatus = orderId ? liveStatusByOrderId?.get(orderId) : undefined;
    const pdfStatus = liveStatus?.pdfStatus
      || this.asString(record.pdf_status)
      || this.asString(record['source_order_pdf_status'] as string)
      || '';
    const linkedDocumentId = liveStatus?.documentId
      || this.asString(record.document_id)
      || this.asString(record['source_order_document_id'] as string)
      || '';

    return {
      id: `${recordId}-${index}`,
      title,
      subtitle,
      orderUrl: this.openableOrderUrl(this.asString(record.order_url)),
      textAvailable: Boolean(record.text_available),
      markdownAvailable: Boolean(record.markdown_available),
      warningCount: Array.isArray(record.source_warnings) ? record.source_warnings.length : 0,
      searchText,
      pdfStatus,
      linkedDocumentId,
    };
  }

  private openableOrderUrl(value: string): string {
    if (!value) {
      return '';
    }
    try {
      const url = new URL(value);
      const isEcourtsApiPdfUrl = url.hostname === 'webapi.ecourtsindia.com' && url.pathname.endsWith('.pdf');
      return isEcourtsApiPdfUrl ? '' : value;
    } catch {
      return '';
    }
  }

  obligationSourceLabel(obligation: LegalObligation): string {
    if ((obligation.source_ref || '').startsWith('post_hearing:')) {
      return 'Source: hearing note';
    }
    if (obligation.source_ref) {
      return `Source: ${this.humanSourceRef(obligation.source_ref)}`;
    }
    if (obligation.source_order_id) {
      return `Source: court order ${obligation.source_order_id}`;
    }
    if (obligation.source_document_id || obligation.source_order_document_id) {
      return 'Source: linked court document';
    }
    return obligation.source_ref ? 'Source: imported court record' : '';
  }

  obligationConfidenceLabel(obligation: LegalObligation): string {
    const label = (obligation.confidence_label || '').toLowerCase();
    if (label === 'candidate') {
      return 'AI candidate';
    }
    if (label === 'needs_careful_review') {
      return 'Needs careful review';
    }
    if (label === 'cannot_determine' || obligation.review_status === 'cannot_determine') {
      return 'Cannot determine';
    }
    return obligation.trust_state === 'ai_extracted_needs_review' ? 'AI candidate' : '';
  }

  obligationConfidenceClass(obligation: LegalObligation): string {
    const label = (obligation.confidence_label || '').toLowerCase();
    if (label === 'candidate') {
      return 'bg-sky-50 text-sky-700 border-sky-200';
    }
    if (label === 'needs_careful_review' || label === 'cannot_determine' || obligation.review_status === 'cannot_determine') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    return 'bg-gray-50 text-gray-600 border-gray-200';
  }

  private toCourtOrderRecordFromObligation(obligation: LegalObligation, index: number): CourtOrderRecord | null {
    const sourceRef = obligation.source_order_id || obligation.source_ref || obligation.action_id || String(index);
    const title = obligation.source_order_id
      ? `Order record ${obligation.source_order_id}`
      : `Order review ${index + 1}`;
    const subtitle = [obligation.description, sourceRef].filter(Boolean).join(' · ');

    return {
      id: `${sourceRef}-${index}`,
      title,
      subtitle,
      orderUrl: '',
      textAvailable: false,
      markdownAvailable: false,
      warningCount: 0,
      searchText: '',
      pdfStatus: obligation.source_order_pdf_status || '',
      linkedDocumentId: obligation.source_order_document_id || '',
    };
  }

  documentCheckboxId(documentId: string): string {
    return `matter-document-${documentId}`;
  }

  setTab(tab: MatterDetailTab): void {
    this.activeTab.set(tab);
  }

  private applyTabFromQueryParam(): void {
    const tabParam = this.route.snapshot.queryParamMap.get('tab');
    if (tabParam === 'obligations' || tabParam === 'timeline' || tabParam === 'overview' || tabParam === 'readiness') {
      this.activeTab.set(tabParam);
    } else if (this.unreviewedObligationCount() > 0 && this.newChangeSignalCount() === 0) {
      this.activeTab.set('obligations');
    }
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
      || event.importance === 'critical'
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
      'timeline-event--accent-critical': event.importance === 'critical' || this.isDisposalEvent(event),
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

  // --- Enhancement 1: Obligation source URL resolution ---
  obligationSourceUrl(obligation: LegalObligation): string | null {
    if (!obligation.source_order_id) return null;
    const orderRecord = this.courtOrderRecords().find(
      record => record.id.startsWith(obligation.source_order_id!) ||
                record.searchText.includes(obligation.source_order_id!)
    );
    return orderRecord?.orderUrl || null;
  }

  // --- Enhancement 3: Timeline enrichment helpers ---
  timelineDotClass(event: LegalTimelineEvent): string {
    const latest = this.latestTimelineEventKeys().has(this.timelineEventKey(event)) ? ' is-latest' : '';
    if (event.importance === 'critical' || this.isDisposalEvent(event)) return `has-critical${latest}`;
    if (event.hearing_note || event.event_type === 'post_hearing_note' || event.event_type === 'hearing_outcome') return `has-note${latest}`;
    if (this.timelineHasOrder(event) || event.linked_document_id) return `has-order${latest}`;
    return latest.trim();
  }

  timelineLinkedDocName(event: LegalTimelineEvent): string {
    const names = this.timelineLinkedDocumentNames(event);
    return names[0] || '';
  }

  timelineLinkedDocumentNames(event: LegalTimelineEvent): string[] {
    return this.timelineLinkedDocuments(event).map(document => document.name);
  }

  timelineLinkedDocuments(event: LegalTimelineEvent): TimelineLinkedDocument[] {
    const ids = this.timelineLinkedDocumentIds(event);
    const noteIds = new Set(event.note_document_ids ?? []);
    return ids.map(id => ({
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

  timelineNoteDocumentNames(event: LegalTimelineEvent): string[] {
    return (event.note_document_ids ?? []).map(id => this.documentName(id));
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

  timelineObligations(event: LegalTimelineEvent): LegalObligation[] {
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

  isHighValueHearing(event: LegalTimelineEvent): boolean {
    return event.importance === 'important' || event.importance === 'critical';
  }

  timelineContextLabel(event: LegalTimelineEvent): string {
    // Visual tiering now carries timeline importance. Repeated warning labels made
    // long court histories feel noisy instead of helpful.
    return '';
  }

  timelineContextReasons(event: LegalTimelineEvent): string {
    return (event.context_reasons ?? []).map(reason => this.titleCase(reason)).join(', ');
  }

  timelineContextClass(event: LegalTimelineEvent): string {
    if (event.hearing_note) {
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    }
    if (event.importance === 'critical') {
      return 'border-rose-200 bg-rose-50 text-rose-800';
    }
    if (event.importance === 'important') {
      return 'border-amber-200 bg-amber-50 text-amber-800';
    }
    return 'border-gray-200 bg-gray-50 text-gray-600';
  }

  timelineBusinessText(event: LegalTimelineEvent): string | null {
    const explicitBusiness = event.business_text?.trim();
    if (explicitBusiness) {
      return explicitBusiness;
    }

    const raw = (event.description || '').replace(/\s+/g, ' ').trim();
    if (!raw.includes('·')) {
      return null;
    }

    const parts = raw.split('·').map(part => part.trim()).filter(Boolean);
    const firstPart = parts[0] || '';
    if (!/^Before:/i.test(firstPart)) {
      return null;
    }

    const businessText = parts.slice(1).join(' · ').trim();
    return businessText || null;
  }

  timelineCourtOfficerText(event: LegalTimelineEvent): string | null {
    const explicitOfficer = event.court_officer?.trim();
    if (explicitOfficer) {
      return explicitOfficer;
    }

    const raw = (event.description || '').replace(/\s+/g, ' ').trim();
    const beforeMatch = raw.match(/^Before:\s*([^·]+)(?:·|$)/i);
    return beforeMatch?.[1]?.trim() || null;
  }

  hasRichDescription(event: LegalTimelineEvent): boolean {
    // Only show description if it contains actual business text beyond just "Before: Judge Name"
    const desc = (event.description || '').trim();
    if (!desc || desc === event.title) return false;
    // If description is ONLY "Before: {judge}" with nothing else, it's not rich
    if (/^Before:\s*[^·]+$/.test(desc) && !desc.includes('·')) return false;
    // If it contains a separator (·) check if there's content after the judge
    if (desc.includes('·')) {
      const parts = desc.split('·').map(p => p.trim());
      // If only one part after "Before:" and it's empty, not rich
      return parts.some((part, i) => i > 0 && part.length > 0);
    }
    return true;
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
    if (event.business_text?.trim()) {
      return event.business_text.trim();
    }
    const raw = (event.description || '').replace(/\s+/g, ' ').trim();
    if (!raw) {
      return '';
    }
    if (raw.includes('·')) {
      const parts = raw.split('·').map(part => part.trim()).filter(Boolean);
      const afterJudge = parts.slice(1).join(' · ').trim();
      if (afterJudge) {
        return afterJudge;
      }
    }
    return raw.replace(/^Before:\s*/i, '').trim();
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

  changeSignalLabel(changeSignal: LegalChangeSignal): string {
    const labels: Record<string, string> = {
      next_date_changed: 'Listed date updated',
      next_date_cleared: 'Listed date unavailable',
      status_changed: 'Case status changed',
      stage_changed: 'Stage updated',
      purpose_changed: 'Purpose updated',
      last_hearing_changed: 'Last completed hearing updated',
      last_business_changed: 'Court business updated',
      bench_changed: 'Bench updated',
      new_timeline_events: 'New hearing history',
      new_order_records: 'New court orders',
      provider_warnings: 'Provider warnings',
      new_order_pdf_available: 'Order PDF now available',
      new_application_records: 'Applications / IAs updated',
      process_service_update: 'Process or service updated',
      registry_defect_update: 'Registry item updated',
      cause_list_update: 'Cause list updated',
      notice_update: 'Notice updated',
      filed_document_update: 'Filed documents updated',
      connected_matter_update: 'Connected matters updated',
      lower_court_context_update: 'Lower court context updated',
      caveat_update: 'Caveat updated',
      criminal_context_update: 'Criminal case details updated',
      provider_analysis_update: 'Provider analysis updated',
    };
    return labels[changeSignal.change_kind] ?? this.titleCase(changeSignal.change_kind);
  }

  changeSignalDotClass(changeSignal: LegalChangeSignal): string {
    const severity = String(changeSignal.severity || '').toLowerCase();
    if (severity === 'critical') {
      return 'bg-rose-600';
    }
    if (severity === 'high') {
      return 'bg-amber-600';
    }
    return 'bg-gray-400';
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
      last_business_changed: 5,
      last_hearing_changed: 6,
      new_timeline_events: 7,
      new_application_records: 8,
      process_service_update: 9,
      registry_defect_update: 10,
      stage_changed: 20,
      purpose_changed: 21,
      bench_changed: 22,
      cause_list_update: 23,
      notice_update: 24,
      filed_document_update: 25,
      connected_matter_update: 26,
      lower_court_context_update: 27,
      caveat_update: 28,
      criminal_context_update: 29,
      provider_analysis_update: 30,
      provider_warnings: 50,
    };
    return priorities[changeSignal.change_kind] ?? 99;
  }

  changeSignalSummary(changeSignal: LegalChangeSignal): string {
    if (changeSignal.change_kind === 'next_date_changed') {
      const dateValue = this.signalStringValue(changeSignal.new_value);
      return dateValue ? this.hearingDateChangeSummary(dateValue) : 'Hearing date changed';
    }
    if (changeSignal.change_kind === 'next_date_cleared') {
      return 'Provider no longer reports a listed date';
    }
    if (changeSignal.change_kind === 'new_timeline_events') {
      const count = this.signalCountValue(changeSignal.new_value);
      return count ? this.countLabel(count, 'hearing row')! : 'Hearing history updated';
    }
    if (changeSignal.change_kind === 'status_changed') {
      const status = this.signalStringValue(changeSignal.new_value);
      return status ? `Status: ${this.titleCase(status)}` : 'Case status changed';
    }
    if (changeSignal.change_kind === 'stage_changed' || changeSignal.change_kind === 'purpose_changed') {
      const value = this.signalStringValue(changeSignal.new_value);
      return value ? this.titleCase(value) : 'Court listing changed';
    }
    if (changeSignal.change_kind === 'last_hearing_changed') {
      const dateValue = this.signalStringValue(changeSignal.new_value);
      return dateValue ? this.formatDate(dateValue) : 'Last completed hearing changed';
    }
    if (changeSignal.change_kind === 'last_business_changed') {
      const value = this.signalStringValue(changeSignal.new_value);
      return value ? this.shortTimelineText(value, 120) : 'Latest business changed';
    }
    if (changeSignal.change_kind === 'bench_changed') {
      return 'Judge or bench changed';
    }
    if (changeSignal.change_kind === 'new_order_records') {
      const count = this.signalCountValue(changeSignal.new_value);
      return count ? this.countLabel(count, 'court order')! : 'Court orders updated';
    }
    if (changeSignal.change_kind === 'new_order_pdf_available') {
      const count = this.signalCountValue(changeSignal.new_value);
      return count ? this.countLabel(count, 'order PDF')! : 'Order PDF available';
    }
    if (this.isEvidenceChangeSignal(changeSignal.change_kind)) {
      const count = this.signalRecordCountValue(changeSignal.new_value);
      return count ? this.countLabel(count, 'record')! : (changeSignal.description || 'Provider returned new legal context');
    }
    return changeSignal.description || changeSignal.title;
  }

  private hearingDateChangeSummary(dateValue: string): string {
    const formatted = this.formatDate(dateValue);
    const delta = this.calendarDayDelta(dateValue);
    if (delta === null) {
      return `Listed date: ${formatted}`;
    }
    if (delta < 0) {
      return `Listed date: ${formatted}. Already passed; verify latest listing.`;
    }
    if (delta === 0) {
      return `Listed today: ${formatted}`;
    }
    return `Next listed: ${formatted}`;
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
    if (result.message) {
      return result.message;
    }
    const providerModifiedAt = result.matter.provider_data_modified_at;
    if (providerModifiedAt) {
      return `Provider data last updated: ${this.formatDateTime(providerModifiedAt)}. If you expected newer activity, registry upload may still be pending. Try again tomorrow.`;
    }
    const checkedAt = result.checked_at || result.matter.last_synced_at;
    if (checkedAt) {
      return `Provider record checked at ${this.formatDateTime(checkedAt)}. If you expected newer activity, registry upload may still be pending. Try again tomorrow.`;
    }
    return 'Provider record checked. If you expected newer activity, registry upload may still be pending. Try again tomorrow.';
  }

  private countLabel(count: number, label: string): string | null {
    if (!count) {
      return null;
    }
    return `${count} ${label}${count === 1 ? '' : 's'}`;
  }

  private signalStringValue(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }

  private signalCountValue(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return value;
    }
    if (typeof value === 'string') {
      const parsed = Number.parseInt(value, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    }
    return null;
  }

  private signalRecordCountValue(value: unknown): number | null {
    const directCount = this.signalCountValue(value);
    if (directCount) {
      return directCount;
    }
    const record = this.asRecord(value);
    const records = this.asArray(record['records']);
    if (records.length) {
      return records.length;
    }
    for (const key of ['count', 'record_count', 'added_count']) {
      const count = this.signalCountValue(record[key]);
      if (count) {
        return count;
      }
    }
    return null;
  }

  private isEvidenceChangeSignal(changeKind: string): boolean {
    return [
      'new_application_records',
      'process_service_update',
      'registry_defect_update',
      'cause_list_update',
      'notice_update',
      'filed_document_update',
      'connected_matter_update',
      'lower_court_context_update',
      'caveat_update',
      'criminal_context_update',
      'provider_analysis_update',
    ].includes(changeKind);
  }

  obligationStatusLabel(obligation: LegalObligation): string {
    const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
    if (['', 'needs_review', 'unreviewed', 'cannot_determine'].includes(reviewStatus)) {
      return 'Needs lawyer review';
    }
    if (['accepted', 'approved', 'verified', 'reviewed', 'edited'].includes(reviewStatus)) {
      return 'Confirmed direction';
    }
    if (reviewStatus === 'dismissed' || reviewStatus === 'rejected' || reviewStatus === 'ignored') {
      return 'Marked not applicable';
    }
    if (reviewStatus === 'done') {
      return 'Completed';
    }
    return this.titleCase(obligation.status ?? obligation.review_status);
  }

  trustStateLabel(trustState: string | null | undefined): string {
    if (trustState === 'provider_verified' || trustState === 'verified') {
      return 'Provider verified';
    }
    if (trustState === 'user_verified' || trustState === 'manual') {
      return 'User verified';
    }
    if (trustState === 'ai_inferred') {
      return 'AI inferred';
    }
    if (trustState === 'unreviewed' || trustState === 'ai_extracted_needs_review') {
      return 'Unreviewed';
    }
    if (trustState === 'stale') {
      return 'Stale';
    }
    if (trustState === 'cannot_determine') {
      return 'Cannot determine';
    }
    if (trustState === 'conflicting_sources') {
      return 'Conflicting sources';
    }
    return 'Unreviewed';
  }

  trustStateClass(trustState: string | null | undefined): string {
    if (trustState === 'provider_verified' || trustState === 'verified') {
      return 'bg-gray-50 text-gray-700 border-gray-200';
    }
    if (trustState === 'user_verified' || trustState === 'manual') {
      return 'bg-gray-50 text-gray-700 border-gray-200';
    }
    if (trustState === 'cannot_determine' || trustState === 'conflicting_sources') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (trustState === 'ai_inferred' || trustState === 'ai_extracted_needs_review' || trustState === 'unreviewed') {
      return 'bg-gray-50 text-gray-700 border-gray-200';
    }
    if (trustState === 'stale') {
      return 'bg-gray-100 text-gray-700 border-gray-300';
    }
    return 'bg-gray-50 text-gray-600 border-gray-200';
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
    return 'bg-amber-50 text-amber-800 border-amber-200';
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

  private calendarDayDelta(dateValue: string | null | undefined): number | null {
    if (!dateValue) {
      return null;
    }
    const targetMs = this.parseBackendDateTimeMs(dateValue);
    const todayMs = this.parseBackendDateTimeMs(this.todayIso());
    if (Number.isNaN(targetMs) || Number.isNaN(todayMs)) {
      return null;
    }
    return Math.round((targetMs - todayMs) / 86_400_000);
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

  private asArray(value: unknown): unknown[] {
    return Array.isArray(value) ? value : [];
  }

  private asString(value: unknown): string {
    return typeof value === 'string' ? value : '';
  }

  private isProcessedDocumentStatus(status: string | null | undefined): boolean {
    const normalized = String(status || '').trim().toLowerCase();
    return normalized === 'processed' || normalized === 'completed';
  }

  private asStringArray(value: unknown): string[] {
    return Array.isArray(value) ? value.filter(item => typeof item === 'string') as string[] : [];
  }

  statusChipClass(matter: LegalMatter): string {
    if (matter.status === 'inactive_over_limit') {
      return 'bg-rose-200/80 text-rose-900 border-rose-400 font-bold';
    }
    if (matter.case_lifecycle?.state === 'disposed' || matter.case_lifecycle?.state === 'abated' || matter.case_lifecycle?.state === 'transferred') {
      return 'bg-slate-200/80 text-slate-800 border-slate-400 font-bold';
    }
    if (matter.case_lifecycle?.state === 'stayed') {
      return 'bg-amber-200/80 text-amber-950 border-amber-400 font-bold';
    }
    if (matter.status === 'active') {
      return 'bg-teal-200/80 text-teal-900 border-teal-400 font-bold';
    }
    if (matter.status === 'stayed') {
      return 'bg-amber-200/80 text-amber-950 border-amber-400 font-bold';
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
      return 'bg-amber-500';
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
      return 'bg-teal-500';
    }
    return 'bg-gray-400';
  }
}
