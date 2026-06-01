/**
 * Legal matter intelligence memo. It renders the BS-owned brief inside the
 * Legal Overview tab as a lawyer-readable summary of status, issues,
 * authorities, risks, and checks without inferring legal truth in Angular.
 */
import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  BookOpen,
  Brain,
  ChevronDown,
  ChevronUp,
  Check,
  ExternalLink,
  FileText,
  FileX,
  LoaderCircle,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  RefreshCw,
  Scale,
  TriangleAlert,
  X,
} from 'lucide-angular';
import {
  LegalMatter,
  LegalMatterIntelligenceChange,
  LegalMatterIntelligenceAuthority,
  LegalMatterIntelligenceBrief,
  LegalMatterIntelligenceItem,
  LegalMatterIntelligenceRefreshStatus,
  LegalMatterIntelligenceStatus,
} from '../../models/legal-matter.model';
import { legalSourceDisplayLabel, legalSourceDisplayLabels } from '../../presentation';
import { legalNoticeCode, legalNoticeMessage } from '../../utils/legal-user-notices';

interface LawyerCheck {
  title: string;
  detail: string;
  kind: 'attention' | 'missing';
  tone: 'default' | 'attention';
  sourceLabel: string;
  sourceUrl: string;
  stableKey: string;
  rank: number | null;
  stateLabel: string;
  stateClass: string;
  stateReason: string;
}

const STATUS_PREVIEW_LENGTH = 260;
const CASE_CONTEXT_PREVIEW_LENGTH = 180;
const DEFAULT_ISSUE_LIMIT = 4;
const DEFAULT_AUTHORITY_LIMIT = 3;
const DEFAULT_RISK_LIMIT = 3;
const DEFAULT_CHECK_LIMIT = 5;
const DEFAULT_SOURCE_LIMIT = 5;

interface PendingChangeStory {
  matterId: string;
  baseSummaryId: string | null;
}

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
        Brain,
        ChevronDown,
        ChevronUp,
        Check,
        ExternalLink,
        FileText,
        FileX,
        LoaderCircle,
        RefreshCw,
        Scale,
        TriangleAlert,
        X,
      }),
    },
  ],
  templateUrl: './matter-intelligence-brief.component.html',
  styleUrl: './matter-intelligence-brief.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatterIntelligenceBriefComponent {
  readonly matter = input<LegalMatter | null>(null);
  readonly brief = input<LegalMatterIntelligenceBrief | null>(null);
  readonly status = input<LegalMatterIntelligenceStatus | null>(null);
  readonly refresh = input<LegalMatterIntelligenceRefreshStatus | null>(null);
  readonly loading = input(false);
  readonly refreshing = input(false);
  readonly embedded = input(false);
  readonly error = input<string | null>(null);
  readonly refreshRequested = output<{ includeResearch?: boolean }>();
  readonly statusExpanded = signal(false);
  readonly caseContextExpanded = signal(false);
  readonly issuesExpanded = signal(false);
  readonly authoritiesExpanded = signal(false);
  readonly risksExpanded = signal(false);
  readonly checksExpanded = signal(false);
  readonly changesExpanded = signal(false);
  readonly sourcesExpanded = signal(false);
  readonly pendingChangeStory = signal<PendingChangeStory | null>(null);
  readonly dismissedChangeStoryKeys = signal<ReadonlySet<string>>(new Set<string>());

  readonly hasBrief = computed(() => Boolean(this.brief()));
  readonly isPending = computed(() => ['queued', 'pending'].includes(this.status()?.run_status ?? ''));
  readonly isRefreshInProgress = computed(() =>
    this.refreshing()
    || this.isActiveRefreshStatus(this.refresh()?.refresh_status)
    || this.isActiveRunStatus(this.status()?.run_status)
  );
  readonly canRefresh = computed(() => Boolean(this.refresh()?.can_refresh) && !this.isRefreshInProgress() && !this.loading());
  readonly showResearchRefreshOption = computed(() =>
    Boolean(this.refresh()?.research_recommendation?.show_option)
    && !this.isRefreshInProgress()
    && !this.loading()
  );
  readonly showRefreshControl = computed(() => !this.loading() && (this.canRefresh() || this.isRefreshInProgress()));
  readonly showActionHeader = computed(() => {
    const isFirstBriefPending = this.embedded() && !this.brief() && this.isRefreshInProgress();
    return !isFirstBriefPending && (
      !this.embedded()
      || this.hasUpdateWaiting()
      || this.showRefreshControl()
      || this.showResearchRefreshOption()
    );
  });
  readonly hasCourtRecordDelta = computed(() => {
    const refresh = this.refresh();
    return refresh?.brief_source_status === 'refresh_required' && (refresh?.court_signal_count ?? 0) > 0;
  });
  readonly hasUpdateWaiting = computed(() => {
    const refresh = this.refresh();
    return this.hasCourtRecordDelta()
      || this.hasInitialImportMaterialReady()
      || refresh?.brief_source_status === 'refresh_available'
      || refresh?.brief_source_status === 'refresh_required'
      || (refresh?.reviewable_source_delta_count ?? 0) > 0;
  });
  readonly hasInitialImportSettling = computed(() =>
    this.refresh()?.brief_source_status === 'initial_import_settling' ||
    this.refresh()?.source_delta_summary?.primary_change_type === 'initial_import_settling'
  );
  readonly hasInitialImportMaterialReady = computed(() =>
    this.refresh()?.brief_source_status === 'initial_import_material_ready' ||
    this.refresh()?.source_delta_summary?.primary_change_type === 'initial_import_material_ready'
  );
  readonly hasPendingDocumentEvidence = computed(() =>
    this.hasInitialImportSettling() ||
    this.refresh()?.brief_source_status === 'evidence_pending' ||
    (this.brief()?.warnings ?? []).some(warning =>
      this.noticeCode(warning) === 'LEGAL_SUMMARY_DELTA_DOCUMENT_EVIDENCE_NOT_COVERED'
    )
  );
  readonly changeLog = computed(() => this.brief()?.change_log ?? []);
  readonly changeSummary = computed(() => this.brief()?.change_summary ?? null);
  readonly changeStoryKey = computed(() => {
    const matterId = this.matter()?.matter_id || this.brief()?.matter_id;
    const summaryId = this.brief()?.summary_id;
    return matterId && summaryId ? `${matterId}:${summaryId}` : null;
  });
  readonly isCurrentSessionChangeStory = computed(() => {
    const pending = this.pendingChangeStory();
    const matterId = this.matter()?.matter_id || this.brief()?.matter_id;
    const summaryId = this.brief()?.summary_id ?? null;
    if (!pending || !matterId || !summaryId || pending.matterId !== matterId) {
      return false;
    }
    return !pending.baseSummaryId || pending.baseSummaryId !== summaryId;
  });
  readonly isInitialBrief = computed(() =>
    this.brief()?.generation_mode === 'initial' || this.changeSummary()?.update_scope === 'initial'
  );
  readonly hasChangeStory = computed(() => {
    const summary = this.changeSummary();
    const key = this.changeStoryKey();
    return Boolean(
      key
      && !this.dismissedChangeStoryKeys().has(key)
      && this.isCurrentSessionChangeStory()
      && !this.isInitialBrief()
      && summary
      && (summary.total_changes || summary.no_safe_changes)
    );
  });
  readonly visibleSources = computed(() =>
    this.sourcesExpanded() ? (this.brief()?.sources_checked ?? []) : (this.brief()?.sources_checked ?? []).slice(0, DEFAULT_SOURCE_LIMIT)
  );
  readonly hiddenSourceCount = computed(() => Math.max(0, (this.brief()?.sources_checked ?? []).length - this.visibleSources().length));
  readonly nonBlockingErrorNotice = computed(() =>
    this.brief() && this.error()
      ? 'The existing brief is still available. The latest update could not be included. Try again.'
      : ''
  );

  readonly matterLine = computed(() => {
    const matter = this.matter();
    if (!matter) return 'Matter context';
    const parts = [
      this.cleanText(matter.case_type_full || matter.case_type),
      this.cleanText(matter.court_name),
    ].filter(Boolean);
    return parts.join(' · ') || 'Matter context';
  });

  readonly currentStatus = computed(() => {
    const brief = this.brief();
    return this.cleanText(brief?.current_position || brief?.one_line_takeaway)
      || 'Latest checked position could not be determined from the checked material.';
  });
  readonly isCurrentStatusLong = computed(() => this.currentStatus().length > STATUS_PREVIEW_LENGTH);
  readonly currentStatusText = computed(() => this.previewText(
    this.currentStatus(),
    STATUS_PREVIEW_LENGTH,
    this.statusExpanded(),
  ));

  readonly shortCaseContext = computed(() => this.cleanText(this.brief()?.case_overview));
  readonly isCaseContextLong = computed(() => this.shortCaseContext().length > CASE_CONTEXT_PREVIEW_LENGTH);
  readonly caseContextText = computed(() => this.previewText(
    this.shortCaseContext(),
    CASE_CONTEXT_PREVIEW_LENGTH,
    this.caseContextExpanded(),
  ));
  readonly clientPosition = computed(() => this.cleanText(this.brief()?.client_position));
  readonly allIssues = computed(() => this.orderedItems(this.brief()?.key_issues ?? []));
  readonly visibleIssues = computed(() => this.issuesExpanded() ? this.allIssues() : this.allIssues().slice(0, DEFAULT_ISSUE_LIMIT));
  readonly hiddenIssueCount = computed(() => Math.max(0, this.allIssues().length - this.visibleIssues().length));
  readonly allRisks = computed(() => this.orderedItems(this.brief()?.risks_to_watch ?? []));
  readonly visibleRisks = computed(() => this.risksExpanded() ? this.allRisks() : this.allRisks().slice(0, DEFAULT_RISK_LIMIT));
  readonly hiddenRiskCount = computed(() => Math.max(0, this.allRisks().length - this.visibleRisks().length));
  readonly allAuthorities = computed(() => this.orderedAuthorities(this.authorityCards()));
  readonly visibleAuthorities = computed(() => this.authoritiesExpanded() ? this.allAuthorities() : this.allAuthorities().slice(0, DEFAULT_AUTHORITY_LIMIT));
  readonly hiddenAuthorityCount = computed(() => Math.max(0, this.allAuthorities().length - this.visibleAuthorities().length));
  readonly authoritySectionTitle = computed(() =>
    this.allAuthorities().some(authority => this.cleanText(authority.applies_to_matter))
      ? 'Authorities that matter'
      : 'Authorities to verify'
  );
  readonly allLawyerChecks = computed<LawyerCheck[]>(() => {
    const checks: LawyerCheck[] = [];
    for (const item of this.brief()?.lawyer_attention_points ?? []) {
      this.addCheck(checks, item, 'default', 'attention');
    }
    for (const item of this.brief()?.missing_materials ?? []) {
      this.addCheck(checks, item, 'attention', 'missing');
    }
    return checks.sort((left, right) => this.rankSortValue(left.rank) - this.rankSortValue(right.rank));
  });
  readonly lawyerChecks = computed(() => this.checksExpanded() ? this.allLawyerChecks() : this.allLawyerChecks().slice(0, DEFAULT_CHECK_LIMIT));
  readonly hiddenCheckCount = computed(() => Math.max(0, this.allLawyerChecks().length - this.lawyerChecks().length));
  readonly warningMessages = computed(() => {
    const topMessage = this.topTrustNotice();
    return (this.brief()?.warnings ?? [])
      .filter(warning => !(this.status()?.refresh_failure_notice && this.noticeCode(warning) === 'LEGAL_MATTER_SUMMARY_STALE'))
      .map(warning => this.noticeMessage(warning))
      .filter(message => message && message !== topMessage)
      .slice(0, 2);
  });
  readonly topTrustNotice = computed(() => {
    if (this.isRefreshInProgress()) {
      return '';
    }
    if (this.status()?.refresh_failure_notice) {
      return 'The existing brief is still available. The latest update could not be included. Try again.';
    }
    const staleWarning = (this.brief()?.warnings ?? []).find(warning => this.noticeCode(warning) === 'LEGAL_MATTER_SUMMARY_STALE');
    if (staleWarning) return this.noticeMessage(staleWarning);
    if (this.hasCourtRecordDelta()) {
      return 'Court record changed after this brief. Update to include the latest checked record.';
    }
    if (this.hasInitialImportMaterialReady()) {
      return 'Imported court order text is ready to add to this brief.';
    }
    if (this.hasInitialImportSettling()) {
      return 'Imported court material is still being incorporated into this matter.';
    }
    if (this.hasPendingDocumentEvidence()) {
      return 'Linked document text is not available yet. Refresh after document processing finishes.';
    }
    const refresh = this.refresh();
    const primaryChange = refresh?.source_delta_summary?.primary_change_type;
    if (primaryChange === 'processing_enriched') {
      return 'Linked document text is now available. Refresh to include it.';
    }
    if (primaryChange === 'source_removed') {
      return 'Checked material changed after this brief. Update available.';
    }
    if (
      (primaryChange === 'source_added' || primaryChange === 'content_changed')
      && (refresh?.source_change_types ?? []).includes('hearing_outcome')
    ) {
      return 'A hearing outcome was logged after this brief. Update available.';
    }
    if (refresh?.brief_source_status === 'refresh_available' || refresh?.brief_source_status === 'refresh_required') {
      return this.cleanSourceDeltaHeadline(refresh?.source_delta_summary?.headline)
        || 'Checked material changed after this brief. Update available.';
    }
    return '';
  });
  readonly checkedMaterialLine = computed(() => {
    const brief = this.brief();
    if (!brief) return 'Checked material not available yet';
    if (brief.checked_material_summary?.length) {
      return brief.checked_material_summary.join(' · ');
    }
    if (brief.source_count > 0) {
      return this.countLabel(brief.source_count, 'checked material');
    }
    return 'Checked material not listed';
  });

  generatedLabel(): string {
    const value = this.brief()?.generated_at;
    if (!value) return 'Not generated yet';
    return `Generated ${this.formatDateTime(value)}`;
  }

  refreshLabel(): string {
    const refresh = this.refresh();
    if (!refresh) return 'Checking material';
    if (this.hasCourtRecordDelta()) {
      return this.countLabel(refresh.court_signal_count || refresh.reviewable_source_delta_count, 'new court signal') || 'Court record changed';
    }
    if (this.hasInitialImportMaterialReady()) {
      return 'Imported court material ready';
    }
    if (this.hasInitialImportSettling()) {
      return 'Import material settling';
    }
    if (this.hasPendingDocumentEvidence()) {
      return this.countLabel(refresh.reviewable_source_delta_count || refresh.source_delta_count, 'document waiting for searchable text')
        || 'Document text pending';
    }
    if (refresh.brief_source_status === 'refresh_available' || refresh.brief_source_status === 'refresh_required') {
      const headline = this.cleanSourceDeltaHeadline(refresh.source_delta_summary?.headline);
      if (headline && headline !== 'Brief is current.') return headline;
      return this.countLabel(refresh.reviewable_source_delta_count || refresh.source_delta_count, 'source change') || 'Brief source changed';
    }
    return 'Brief current';
  }

  refreshButtonLabel(): string {
    if (this.isRefreshInProgress()) return 'Updating brief';
    const refresh = this.refresh();
    if (refresh?.refresh_mode === 'initial_retry_required') return 'Retry brief';
    if (this.hasCourtRecordDelta()) return 'Update brief with latest court record';
    if (this.hasInitialImportMaterialReady()) return 'Update brief with imported court material';
    if (this.hasInitialImportSettling()) return 'Waiting for imported court material';
    if (this.hasPendingDocumentEvidence()) return 'Retry missing document text';
    if (this.hasUpdateWaiting()) return 'Update brief';
    return 'Refresh brief';
  }

  updateWaitingButtonLabel(): string {
    if (this.isRefreshInProgress()) return 'Updating brief';
    const prefix = this.hasPendingDocumentEvidence() && !this.hasInitialImportMaterialReady()
      ? 'Retry brief: '
      : 'Update brief: ';
    return `${this.canRefresh() ? prefix : 'Brief update: '}${this.refreshLabel()}`;
  }

  summaryStateLabel(): string {
    if (this.loading()) return 'Checking brief';
    if (this.isRefreshInProgress()) return 'Updating brief';
    if (this.status()?.run_status === 'failed') return 'Brief needs retry';
    if (!this.brief()) return 'Brief not ready';
    return this.refreshLabel();
  }

  summaryStateClass(): string {
    if (this.isRefreshInProgress()) return 'border-teal-200 bg-teal-50 text-teal-800';
    if (this.status()?.run_status === 'failed') return 'border-amber-200 bg-amber-50 text-amber-800';
    if (!this.brief()) return 'border-slate-200 bg-slate-50 text-slate-700';
    return this.refreshChipClass();
  }

  changeStoryTitle(): string {
    const summary = this.changeSummary();
    if (summary?.no_safe_changes) return 'No safe summary changes found';
    if (summary?.total_changes) {
      return `${summary.total_changes} brief ${summary.total_changes === 1 ? 'section' : 'sections'} updated`;
    }
    return 'Summary change record';
  }

  changeStoryDetail(): string {
    const summary = this.changeSummary();
    if (summary?.no_safe_changes) {
      return summary.no_safe_changes_message || 'Reviewed the changed source material without changing the brief.';
    }
    const parts = [
      this.countLabel(summary?.risk_changes ?? 0, 'risk'),
      this.countLabel(summary?.attention_changes ?? 0, 'lawyer check'),
      this.countLabel(summary?.issue_changes ?? 0, 'issue'),
      this.countLabel(summary?.source_ref_changes ?? 0, 'source note'),
    ].filter(Boolean);
    const changed = parts.length ? parts.join(' · ') : 'Updated from changed checked material';
    const preserved = summary?.stable_sections_preserved?.length ? 'Core facts and authorities stayed preserved.' : '';
    return [changed, preserved].filter(Boolean).join(' ');
  }

  changeSectionLabel(section: string | null | undefined): string {
    const value = this.cleanText(section);
    if (value === 'risk_flags') return 'Risk flags';
    if (value === 'lawyer_attention_points') return 'Lawyer checks';
    if (value === 'key_issues') return 'Case turns on';
    if (value === 'source_refs') return 'Checked material';
    if (value === 'current_status') return 'Latest checked status';
    return value ? value.replace(/_/g, ' ') : 'Brief';
  }

  changeOperationLabel(change: LegalMatterIntelligenceChange): string {
    const value = this.cleanText(change.operation);
    if (value === 'upsert') return 'Updated';
    if (value === 'resolve') return 'Resolved';
    if (value === 'add_ref') return 'Source added';
    if (value === 'remove_ref') return 'Source removed';
    return value ? value.replace(/_/g, ' ') : 'Changed';
  }

  changeSourceLine(change: LegalMatterIntelligenceChange): string {
    return this.sourceRefLabels(change.source_refs).join(' · ');
  }

  sourceTypeLabel(type: string | null | undefined): string {
    const value = this.cleanText(type);
    if (value === 'court_snapshot') return 'Court record';
    if (value === 'uploaded_document') return 'Uploaded file';
    if (value === 'lawyer_note') return 'Lawyer note';
    if (value === 'indian_kanoon_authority') return 'Authority';
    return value ? value.replace(/_/g, ' ') : 'Source';
  }

  private cleanSourceDeltaHeadline(value: string | null | undefined): string {
    return this.cleanText(value).replace(/\s+Refresh\s+before\s+\w+\.?$/i, ' Update available.');
  }

  emptyStateText(): string {
    const runStatus = this.status()?.run_status;
    if (runStatus === 'queued' || runStatus === 'pending') {
      return 'Matter intelligence is being prepared.';
    }
    if (runStatus === 'failed') {
      return 'Matter intelligence could not be prepared.';
    }
    return 'Matter intelligence will appear after import completes.';
  }

  emptyStateDetail(): string {
    const runStatus = this.status()?.run_status;
    if (runStatus === 'queued' || runStatus === 'pending') {
      return 'The checked court record and linked files are being shaped into a lawyer-readable brief.';
    }
    if (runStatus === 'failed') {
      return this.noticeMessage(this.status()?.failure_notice) || 'Check the matter material and try again.';
    }
    return 'Import the matter and link available pleadings, orders, or notes to make this section useful.';
  }

  itemTitle(item: LegalMatterIntelligenceItem): string {
    return this.cleanText(item.label || item.text) || 'Review point';
  }

  itemDetail(item: LegalMatterIntelligenceItem): string {
    if (item.label && item.detail) return this.cleanText(item.detail);
    if (item.label && item.text !== item.label) return this.cleanText(item.text);
    return this.cleanText(item.detail || '');
  }

  itemSourceUrl(item: LegalMatterIntelligenceItem): string {
    return this.cleanText(item.source_url || this.firstSourceRefUrl(item.source_refs));
  }

  riskSupportLine(item: LegalMatterIntelligenceItem): string {
    return this.cleanText(item.source_label || item.provider || this.firstSourceRefLabel(item.source_refs));
  }

  itemStateLabel(item: LegalMatterIntelligenceItem): string {
    const state = this.itemStateKey(item);
    if (state === 'resolved') return 'Resolved';
    if (state === 'new') return 'New';
    if (state === 'updated') return 'Updated';
    if (state === 'below_cap') return 'Hidden below default view';
    return '';
  }

  itemStateClass(item: LegalMatterIntelligenceItem): string {
    const state = this.itemStateKey(item);
    if (state === 'resolved') return 'border-slate-300 bg-slate-100 text-slate-700';
    if (state === 'new') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    if (state === 'updated') return 'border-sky-200 bg-sky-50 text-sky-800';
    if (state === 'below_cap') return 'border-slate-200 bg-white text-slate-600';
    return '';
  }

  itemStateReason(item: LegalMatterIntelligenceItem): string {
    return this.cleanText(item.resolved_reason || item.change_reason || item.display_reason);
  }

  hiddenRiskButtonLabel(): string {
    const count = this.hiddenRiskCount();
    if (this.risksExpanded()) return 'Show fewer risks';
    return `Show ${count} more ${count === 1 ? 'risk' : 'risks'}`;
  }

  authorityMeta(authority: LegalMatterIntelligenceAuthority): string {
    return [authority.citation, authority.court].map(value => this.cleanText(value)).filter(Boolean).join(' · ');
  }

  authoritySourceLine(authority: LegalMatterIntelligenceAuthority): string {
    return [authority.provider, authority.source_label].map(value => this.cleanText(value)).filter(Boolean).join(' · ');
  }

  noticeMessage(notice: unknown): string {
    return legalNoticeMessage(notice);
  }

  noticeCode(notice: unknown): string {
    return legalNoticeCode(notice);
  }

  severityLabel(severity: string | null | undefined): string {
    const value = (severity || '').toLowerCase();
    if (value === 'critical') return 'High attention';
    if (value === 'high') return 'High';
    if (value === 'medium') return 'Medium';
    if (value === 'low') return 'Low';
    return 'Review';
  }

  severityClass(severity: string | null | undefined): string {
    const value = (severity || '').toLowerCase();
    if (value === 'high' || value === 'critical') return 'border-amber-200 bg-amber-50 text-amber-900';
    if (value === 'medium') return 'border-amber-200 bg-amber-50 text-amber-900';
    if (value === 'low') return 'border-sky-200 bg-sky-50 text-sky-900';
    return 'border-slate-200 bg-slate-50 text-slate-800';
  }

  refreshChipClass(): string {
    const refresh = this.refresh();
    if (this.hasCourtRecordDelta()) return 'border-amber-200 bg-amber-50 text-amber-800';
    if (this.hasInitialImportMaterialReady()) return 'border-teal-200 bg-teal-50 text-teal-800';
    if (this.hasInitialImportSettling()) return 'border-sky-200 bg-sky-50 text-sky-800';
    if (refresh?.research_recommendation?.show_option && !this.hasUpdateWaiting()) return 'border-sky-200 bg-sky-50 text-sky-800';
    if (refresh?.brief_source_status === 'evidence_pending') return 'border-sky-200 bg-sky-50 text-sky-800';
    if (refresh?.brief_source_status === 'refresh_available' || refresh?.brief_source_status === 'refresh_required') {
      return 'border-indigo-200 bg-indigo-50 text-indigo-800';
    }
    return 'border-slate-200 bg-slate-50 text-slate-700';
  }

  topTrustNoticeClass(): string {
    if (this.hasInitialImportMaterialReady()) return 'border-teal-200 bg-teal-50';
    if (this.hasInitialImportSettling()) return 'border-sky-200 bg-sky-50';
    return 'border-amber-200 bg-amber-50';
  }

  topTrustNoticeIcon(): string {
    if (this.hasInitialImportMaterialReady()) return 'file-text';
    if (this.hasInitialImportSettling()) return 'clock';
    return 'triangle-alert';
  }

  topTrustNoticeIconClass(): string {
    if (this.hasInitialImportMaterialReady()) return 'text-teal-700';
    if (this.hasInitialImportSettling()) return 'text-sky-700';
    return 'text-amber-700';
  }

  topTrustNoticeTextClass(): string {
    if (this.hasInitialImportMaterialReady()) return 'text-teal-950';
    if (this.hasInitialImportSettling()) return 'text-sky-950';
    return 'text-amber-950';
  }

  onRefresh(includeResearch = false): void {
    if (!includeResearch && !this.canRefresh()) return;
    if (includeResearch && !this.showResearchRefreshOption()) return;
    const matterId = this.matter()?.matter_id || this.brief()?.matter_id;
    if (matterId) {
      this.pendingChangeStory.set({
        matterId,
        baseSummaryId: this.brief()?.summary_id ?? null,
      });
      this.changesExpanded.set(false);
    }
    this.refreshRequested.emit({ includeResearch });
  }

  private isActiveRunStatus(status: string | null | undefined): boolean {
    return status === 'queued' || status === 'pending';
  }

  private isActiveRefreshStatus(status: string | null | undefined): boolean {
    return status === 'queued' || status === 'running' || status === 'in_progress' || status === 'processing';
  }

  toggleStatus(): void {
    this.statusExpanded.set(!this.statusExpanded());
  }

  toggleCaseContext(): void {
    this.caseContextExpanded.set(!this.caseContextExpanded());
  }

  toggleIssues(): void {
    this.issuesExpanded.set(!this.issuesExpanded());
  }

  toggleAuthorities(): void {
    this.authoritiesExpanded.set(!this.authoritiesExpanded());
  }

  toggleRisks(): void {
    this.risksExpanded.set(!this.risksExpanded());
  }

  toggleChecks(): void {
    this.checksExpanded.set(!this.checksExpanded());
  }

  toggleChanges(): void {
    this.changesExpanded.set(!this.changesExpanded());
  }

  dismissChangeStory(): void {
    const key = this.changeStoryKey();
    if (!key) {
      return;
    }
    this.dismissedChangeStoryKeys.update(keys => new Set([...keys, key]));
    this.changesExpanded.set(false);
  }

  toggleSources(): void {
    this.sourcesExpanded.set(!this.sourcesExpanded());
  }

  private authorityCards(): LegalMatterIntelligenceAuthority[] {
    const brief = this.brief();
    if (!brief) return [];
    if (brief.authority_cards?.length) return brief.authority_cards;
    return (brief.authorities_to_verify ?? []).map(item => ({
      title: this.itemTitle(item),
      ratio: this.itemDetail(item),
      provider: item.provider,
      source_label: item.source_label || this.firstSourceRefLabel(item.source_refs),
      source_url: item.source_url || this.firstSourceRefUrl(item.source_refs),
      display_rank: item.display_rank,
    }));
  }

  private addCheck(
    target: LawyerCheck[],
    item: LegalMatterIntelligenceItem,
    tone: LawyerCheck['tone'],
    kind: LawyerCheck['kind'],
  ): void {
    const title = this.itemTitle(item);
    const stableKey = this.cleanText(item.stable_key);
    const duplicate = target.some(check =>
      stableKey ? check.stableKey === stableKey : check.title.toLowerCase() === title.toLowerCase()
    );
    if (!title || duplicate) return;
    target.push({
      title,
      detail: this.itemDetail(item),
      kind,
      tone,
      sourceLabel: this.riskSupportLine(item),
      sourceUrl: this.itemSourceUrl(item),
      stableKey,
      rank: item.display_rank ?? null,
      stateLabel: this.itemStateLabel(item),
      stateClass: this.itemStateClass(item),
      stateReason: this.itemStateReason(item),
    });
  }

  private orderedItems(items: LegalMatterIntelligenceItem[]): LegalMatterIntelligenceItem[] {
    return [...items].sort((left, right) => {
      const leftRank = left.display_rank ?? Number.MAX_SAFE_INTEGER;
      const rightRank = right.display_rank ?? Number.MAX_SAFE_INTEGER;
      return leftRank - rightRank;
    });
  }

  private orderedAuthorities(authorities: LegalMatterIntelligenceAuthority[]): LegalMatterIntelligenceAuthority[] {
    return [...authorities].sort((left, right) =>
      this.rankSortValue(left.display_rank ?? null) - this.rankSortValue(right.display_rank ?? null)
    );
  }

  private rankSortValue(value: number | null): number {
    return value ?? Number.MAX_SAFE_INTEGER;
  }

  private itemStateKey(item: LegalMatterIntelligenceItem): string {
    const changeStatus = this.cleanText(item.change_status);
    if (this.cleanText(item.resolution_status) === 'resolved' || changeStatus === 'resolved') return 'resolved';
    if (changeStatus === 'new') return 'new';
    if (changeStatus === 'updated') return 'updated';
    if (item.below_display_cap) return 'below_cap';
    return '';
  }

  private firstSourceRefLabel(refs: Array<Record<string, unknown> | string> | undefined): string {
    const first = (refs ?? [])[0];
    if (!first) return '';
    return legalSourceDisplayLabel(first, 'Checked source').label;
  }

  private firstSourceRefUrl(refs: Array<Record<string, unknown> | string> | undefined): string {
    const first = (refs ?? [])[0];
    if (!first || typeof first === 'string') return '';
    return this.cleanText(first['url'] || first['source_url']);
  }

  private sourceRefLabels(refs: Array<Record<string, unknown> | string> | undefined): string[] {
    return legalSourceDisplayLabels(refs, 'Checked source', 3);
  }

  private previewText(text: string, limit: number, expanded: boolean): string {
    if (expanded || text.length <= limit) return text;
    return `${text.slice(0, limit).trim()}...`;
  }

  private cleanText(value: unknown): string {
    return String(value || '').trim().replace(/\s+/g, ' ');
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
