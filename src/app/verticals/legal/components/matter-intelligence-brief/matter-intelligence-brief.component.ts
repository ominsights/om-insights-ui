/**
 * Legal matter intelligence memo. It renders the BS-owned brief inside the
 * Legal Overview tab as a lawyer-readable summary of status, issues,
 * authorities, risks, and checks without inferring legal truth in Angular.
 */
import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  BookOpen,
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
  ShieldCheck,
  TriangleAlert,
} from 'lucide-angular';
import {
  LegalMatter,
  LegalMatterIntelligenceAuthority,
  LegalMatterIntelligenceBrief,
  LegalMatterIntelligenceItem,
  LegalMatterIntelligenceRefreshStatus,
  LegalMatterIntelligenceStatus,
} from '../../models/legal-matter.model';

interface LawyerCheck {
  title: string;
  detail: string;
  kind: 'attention' | 'missing';
  tone: 'default' | 'attention';
  sourceLabel: string;
  sourceUrl: string;
  stableKey: string;
  rank: number | null;
}

const STATUS_PREVIEW_LENGTH = 260;
const CASE_CONTEXT_PREVIEW_LENGTH = 180;
const DEFAULT_ISSUE_LIMIT = 4;
const DEFAULT_AUTHORITY_LIMIT = 3;
const DEFAULT_RISK_LIMIT = 3;
const DEFAULT_CHECK_LIMIT = 5;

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
        ChevronDown,
        ChevronUp,
        Check,
        ExternalLink,
        FileText,
        FileX,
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
  readonly matter = input<LegalMatter | null>(null);
  readonly brief = input<LegalMatterIntelligenceBrief | null>(null);
  readonly status = input<LegalMatterIntelligenceStatus | null>(null);
  readonly refresh = input<LegalMatterIntelligenceRefreshStatus | null>(null);
  readonly loading = input(false);
  readonly refreshing = input(false);
  readonly error = input<string | null>(null);
  readonly refreshRequested = output<void>();
  readonly statusExpanded = signal(false);
  readonly caseContextExpanded = signal(false);
  readonly issuesExpanded = signal(false);
  readonly authoritiesExpanded = signal(false);
  readonly risksExpanded = signal(false);
  readonly checksExpanded = signal(false);

  readonly hasBrief = computed(() => Boolean(this.brief()));
  readonly isPending = computed(() => ['queued', 'pending'].includes(this.status()?.run_status ?? ''));
  readonly canRefresh = computed(() => Boolean(this.refresh()?.can_refresh) && !this.refreshing() && !this.loading());
  readonly hasUpdateWaiting = computed(() => {
    const refresh = this.refresh();
    return refresh?.refresh_mode === 'court_refresh_required'
      || refresh?.refresh_mode === 'research_refresh_suggested'
      || refresh?.summary_delta_status === 'has_delta'
      || (refresh?.new_delta_count ?? 0) > 0;
  });

  readonly matterLine = computed(() => {
    const matter = this.matter();
    if (!matter) return 'Matter context';
    const parts = [
      this.cleanText(matter.case_type_full || matter.case_type),
      (matter.acts_sections || []).slice(0, 2).join(', '),
      this.cleanText(matter.court_name),
    ].filter(Boolean);
    return parts.join(' · ') || 'Matter context';
  });
  readonly matterTitle = computed(() => this.cleanText(this.matter()?.title));

  readonly currentStatus = computed(() => {
    const brief = this.brief();
    return this.cleanText(brief?.current_position || brief?.one_line_takeaway)
      || 'Current position could not be determined from the checked material.';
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
      .map(warning => this.warningMessage(warning))
      .filter(message => message && message !== topMessage)
      .slice(0, 2);
  });
  readonly topTrustNotice = computed(() => {
    const staleWarning = (this.brief()?.warnings ?? []).find(warning => this.warningCode(warning) === 'LEGAL_MATTER_SUMMARY_STALE');
    if (staleWarning) return this.warningMessage(staleWarning);
    if (this.refresh()?.refresh_mode === 'court_refresh_required') {
      return 'Court record changed after this brief. Update before relying on this memo.';
    }
    if (this.refresh()?.refresh_mode === 'research_refresh_suggested') {
      return 'Authorities may need another check before citation.';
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
    if (refresh.refresh_mode === 'court_refresh_required') {
      return this.countLabel(refresh.court_signal_count || refresh.new_delta_count, 'new court signal') || 'Court record changed';
    }
    if (refresh.refresh_mode === 'research_refresh_suggested') {
      return 'Authorities may need review';
    }
    if (refresh.summary_delta_status === 'has_delta') {
      return this.countLabel(refresh.new_delta_count || refresh.new_source_count, 'new material') || 'New material available';
    }
    return 'Brief current';
  }

  refreshButtonLabel(): string {
    if (this.refreshing()) return 'Updating...';
    const refresh = this.refresh();
    if (refresh?.refresh_mode === 'court_refresh_required') return 'Update with latest court record';
    if (refresh?.refresh_mode === 'research_refresh_suggested') return 'Recheck authorities';
    if (this.hasUpdateWaiting()) return 'Refresh with new material';
    return 'Update brief';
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
      return this.status()?.failure_reason || 'Check the matter material and try again.';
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

  authorityMeta(authority: LegalMatterIntelligenceAuthority): string {
    return [authority.citation, authority.court].map(value => this.cleanText(value)).filter(Boolean).join(' · ');
  }

  authoritySourceLine(authority: LegalMatterIntelligenceAuthority): string {
    return [authority.provider, authority.source_label].map(value => this.cleanText(value)).filter(Boolean).join(' · ');
  }

  warningMessage(warning: Record<string, unknown>): string {
    return this.cleanText(warning['message'] || warning['detail'] || warning['code'] || 'Review before relying.');
  }

  warningCode(warning: Record<string, unknown>): string {
    return this.cleanText(warning['code']);
  }

  severityLabel(severity: string | null | undefined): string {
    const value = (severity || '').toLowerCase();
    if (value === 'critical') return 'Critical';
    if (value === 'high') return 'High';
    if (value === 'medium') return 'Medium';
    if (value === 'low') return 'Low';
    return 'Review';
  }

  severityClass(severity: string | null | undefined): string {
    const value = (severity || '').toLowerCase();
    if (value === 'high' || value === 'critical') return 'border-rose-200 bg-rose-50 text-rose-900';
    if (value === 'medium') return 'border-amber-200 bg-amber-50 text-amber-900';
    if (value === 'low') return 'border-sky-200 bg-sky-50 text-sky-900';
    return 'border-slate-200 bg-slate-50 text-slate-800';
  }

  refreshChipClass(): string {
    const refresh = this.refresh();
    if (refresh?.refresh_mode === 'court_refresh_required') return 'border-amber-200 bg-amber-50 text-amber-800';
    if (refresh?.refresh_mode === 'research_refresh_suggested') return 'border-sky-200 bg-sky-50 text-sky-800';
    if (refresh?.summary_delta_status === 'has_delta') return 'border-indigo-200 bg-indigo-50 text-indigo-800';
    return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  }

  onRefresh(): void {
    if (!this.canRefresh()) return;
    this.refreshRequested.emit();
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

  private firstSourceRefLabel(refs: Array<Record<string, unknown> | string> | undefined): string {
    const first = (refs ?? [])[0];
    if (!first) return '';
    if (typeof first === 'string') return first;
    return this.cleanText(first['label'] || first['title'] || first['source_id'] || first['locator'] || 'Source');
  }

  private firstSourceRefUrl(refs: Array<Record<string, unknown> | string> | undefined): string {
    const first = (refs ?? [])[0];
    if (!first || typeof first === 'string') return '';
    return this.cleanText(first['url'] || first['source_url']);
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
