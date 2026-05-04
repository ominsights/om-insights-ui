import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BusinessService } from '@core/services/business.service';
import { ToastService } from '@core/services/toast.service';
import {
  Archive,
  ArrowLeft,
  Check,
  Clock3,
  FileText,
  ListChecks,
  LoaderCircle,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  Pencil,
  ScanSearch,
  Search,
  ShieldAlert,
  TriangleAlert,
  X,
} from 'lucide-angular';
import { LegalMatterFormComponent } from '../../components/legal-matter-form/legal-matter-form.component';
import {
  CLIENT_ROLE_OPTIONS,
  COURT_TYPE_OPTIONS,
  LegalChangeSignal,
  LegalMatter,
  LegalMatterFormPayload,
  LegalMatterSourceSnapshot,
  LegalObligation,
  LegalTimelineEvent,
  MATTER_STATUS_OPTIONS,
  MATTER_TYPE_OPTIONS,
  UpdateLegalMatterPayload,
  labelForOption,
} from '../../models/legal-matter.model';
import { LegalMatterStore } from '../../stores/legal-matter.store';

type MatterDetailTab = 'overview' | 'timeline' | 'obligations';

interface MatterDocument {
  id: string;
  name: string;
  projectName: string;
  status: string;
  uploadedAt: string;
}

interface RawProjectDocument {
  document_id?: string;
  id?: string;
  filename?: string;
  name?: string;
  status?: string;
  created_at?: string;
  uploadedAt?: string;
}

interface RawProject {
  id: string;
  name: string;
  documents?: RawProjectDocument[];
}

interface SourceSnapshotSummary {
  title: string;
  courtLine: string;
  partiesLine: string;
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

@Component({
  selector: 'app-legal-matter-detail',
  standalone: true,
  imports: [FormsModule, RouterLink, NgClass, LucideAngularModule, LegalMatterFormComponent],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({
        Archive,
        ArrowLeft,
        Check,
        Clock3,
        FileText,
        ListChecks,
        LoaderCircle,
        Pencil,
        ScanSearch,
        Search,
        ShieldAlert,
        TriangleAlert,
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

  readonly matter = this.store.selectedMatter;
  readonly isLoading = this.store.isLoading;
  readonly isSaving = this.store.isSaving;
  readonly timeline = this.store.timeline;
  readonly obligations = this.store.obligations;
  readonly changeSignals = this.store.changeSignals;
  readonly sourceSnapshot = this.store.sourceSnapshot;
  readonly isSourceSnapshotLoading = this.store.isSourceSnapshotLoading;

  readonly isEditing = signal(false);
  readonly activeTab = signal<MatterDetailTab>('overview');
  readonly showArchiveConfirm = signal(false);
  readonly showSourceSnapshot = signal(false);
  readonly documents = signal<MatterDocument[]>([]);
  readonly linkedDocumentIds = signal<Set<string>>(new Set<string>());
  readonly documentsLoading = signal(false);
  readonly documentSearch = signal('');

  readonly linkedDocuments = computed(() => this.documents().filter(document => this.linkedDocumentIds().has(document.id)));
  readonly openObligationCount = computed(() =>
    this.obligations().filter(obligation => this.canReviewObligation(obligation)).length
  );
  readonly unreviewedObligationCount = computed(() =>
    this.obligations().filter(obligation => this.canReviewObligation(obligation)).length
  );
  readonly newChangeSignalCount = computed(() =>
    this.changeSignals().filter(changeSignal => changeSignal.is_new_since_last_review).length
  );
  readonly filteredDocuments = computed(() => {
    const query = this.documentSearch().trim().toLowerCase();
    if (!query) {
      return this.documents();
    }
    return this.documents().filter(document =>
      document.name.toLowerCase().includes(query) ||
      document.projectName.toLowerCase().includes(query)
    );
  });

  ngOnInit(): void {
    const matterId = this.route.snapshot.paramMap.get('matterId');
    if (!matterId) {
      void this.router.navigate(['/my/business/vertical/legal/matters']);
      return;
    }

    this.loadMatter(matterId);
    this.loadDocuments();
  }

  loadMatter(matterId: string): void {
    this.store.loadMatter(matterId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: matter => {
        this.linkedDocumentIds.set(new Set(matter.linked_document_ids));
        this.store.loadMatterWorkflows(matter.matter_id);
      },
      error: () => {
        this.toast.error({ title: 'Matter not found', message: 'The legal matter could not be opened.' });
        void this.router.navigate(['/my/business/vertical/legal/matters']);
      },
    });
  }

  loadDocuments(): void {
    this.documentsLoading.set(true);
    this.businessService.getProjectsWithDocuments({ forceRefresh: true }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: projects => {
        const documents: MatterDocument[] = [];
        for (const project of projects as unknown as RawProject[]) {
          for (const document of project.documents ?? []) {
            const id = document.document_id ?? document.id;
            const name = document.filename ?? document.name;
            if (!id || !name) {
              continue;
            }
            documents.push({
              id,
              name,
              projectName: project.name,
              status: document.status ?? 'ready',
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

  updateMatter(payload: LegalMatterFormPayload): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }

    const update: UpdateLegalMatterPayload = {
      ...payload,
      linked_document_ids: Array.from(this.linkedDocumentIds()),
    };

    this.store.updateMatter(matter.matter_id, update).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updatedMatter => {
        this.linkedDocumentIds.set(new Set(updatedMatter.linked_document_ids));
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
      } else {
        next.delete(documentId);
      }
      return next;
    });
  }

  saveDocumentLinks(): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }

    this.store.linkDocuments(matter.matter_id, Array.from(this.linkedDocumentIds())).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updatedMatter => {
        this.linkedDocumentIds.set(new Set(updatedMatter.linked_document_ids));
        this.toast.success({ title: 'Documents linked', message: 'Matter document links updated.' });
      },
      error: () => {
        this.toast.error({ title: 'Could not link documents', message: 'Please try again.' });
      },
    });
  }

  openSourceSnapshot(): void {
    const matter = this.matter();
    if (!matter?.import_snapshot_id) {
      this.toast.error({ title: 'No source snapshot', message: 'This matter was not created from a court import.' });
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

  requestArchive(): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }
    this.showArchiveConfirm.set(true);
  }

  cancelArchive(): void {
    this.showArchiveConfirm.set(false);
  }

  confirmArchive(): void {
    const matter = this.matter();
    if (!matter) {
      return;
    }

    this.store.deleteMatter(matter.matter_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.showArchiveConfirm.set(false);
        this.toast.success({ title: 'Matter archived', message: 'The matter was removed from the active list.' });
        void this.router.navigate(['/my/business/vertical/legal/matters']);
      },
      error: () => {
        this.toast.error({ title: 'Could not archive matter', message: 'Please try again.' });
      },
    });
  }

  acceptObligation(obligation: LegalObligation): void {
    this.reviewObligation(obligation, 'accept');
  }

  dismissObligation(obligation: LegalObligation): void {
    this.reviewObligation(obligation, 'dismiss');
  }

  canReviewObligation(obligation: LegalObligation): boolean {
    const reviewStatus = (obligation.review_status || obligation.status || '').toLowerCase();
    return ['', 'needs_review', 'unreviewed'].includes(reviewStatus);
  }

  private reviewObligation(obligation: LegalObligation, decision: 'accept' | 'dismiss'): void {
    const matter = this.matter();
    if (!matter || !obligation.action_id) {
      return;
    }

    this.store.reviewObligation(matter.matter_id, obligation.action_id, decision).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.success({
          title: decision === 'accept' ? 'Review accepted' : 'Review dismissed',
          message: decision === 'accept'
            ? 'The imported order review is now part of the action ledger.'
            : 'The imported order review was dismissed.',
        });
      },
      error: () => {
        this.toast.error({ title: 'Could not update review', message: 'Please try again.' });
      },
    });
  }

  isLinked(documentId: string): boolean {
    return this.linkedDocumentIds().has(documentId);
  }

  matterTypeLabel(matter: LegalMatter): string {
    return labelForOption(MATTER_TYPE_OPTIONS, matter.matter_type);
  }

  statusLabel(matter: LegalMatter): string {
    return labelForOption(MATTER_STATUS_OPTIONS, matter.status);
  }

  courtTypeLabel(matter: LegalMatter): string {
    return labelForOption(COURT_TYPE_OPTIONS, matter.court_type);
  }

  clientRoleLabel(matter: LegalMatter): string {
    return labelForOption(CLIENT_ROLE_OPTIONS, matter.client_role);
  }

  formatDate(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return '-';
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

  matterDateLabel(matter: LegalMatter): string {
    return matter.status === 'disposed' ? 'Listed' : 'Next';
  }

  formatDateTime(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return '-';
    }
    try {
      return new Date(dateValue).toLocaleString('en-IN', {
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

  formatJson(value: unknown): string {
    return JSON.stringify(value ?? {}, null, 2);
  }

  sourceSnapshotSummary(snapshot: LegalMatterSourceSnapshot): SourceSnapshotSummary {
    const payload = snapshot.normalized_payload ?? {};
    const matter = this.asRecord(payload['matter']);
    const petitioners = this.asStringArray(matter['petitioners']);
    const respondents = this.asStringArray(matter['respondents']);
    const courtName = this.asString(matter['court_name']) || 'Court not available';
    const status = this.asString(matter['status']);
    const stage = this.asString(matter['stage']);

    return {
      title: this.asString(matter['title']) || this.matter()?.title || 'Imported matter',
      courtLine: [courtName, status, stage].filter(Boolean).join(' · '),
      partiesLine: [petitioners[0], respondents[0]].filter(Boolean).join(' vs ') || '-',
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

  documentCheckboxId(documentId: string): string {
    return `matter-document-${documentId}`;
  }

  setTab(tab: MatterDetailTab): void {
    this.activeTab.set(tab);
  }

  timelineEventLabel(event: LegalTimelineEvent): string {
    return this.titleCase(event.event_type);
  }

  changeSignalLabel(changeSignal: LegalChangeSignal): string {
    return this.titleCase(changeSignal.change_kind);
  }

  obligationStatusLabel(obligation: LegalObligation): string {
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
      return 'bg-sky-50 text-sky-700 border-sky-200';
    }
    if (trustState === 'user_verified' || trustState === 'manual') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (trustState === 'cannot_determine' || trustState === 'conflicting_sources') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (trustState === 'ai_inferred' || trustState === 'ai_extracted_needs_review' || trustState === 'unreviewed') {
      return 'bg-yellow-50 text-yellow-800 border-yellow-200';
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

  private titleCase(value: string | null | undefined): string {
    if (!value) {
      return '-';
    }
    return value
      .replace(/_/g, ' ')
      .replace(/\b\w/g, letter => letter.toUpperCase());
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

  private asStringArray(value: unknown): string[] {
    return Array.isArray(value) ? value.filter(item => typeof item === 'string') as string[] : [];
  }

  statusChipClass(matter: LegalMatter): string {
    if (matter.status === 'active') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (matter.status === 'stayed') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (matter.status === 'disposed') {
      return 'bg-sky-50 text-sky-700 border-sky-200';
    }
    return 'bg-gray-50 text-gray-600 border-gray-200';
  }
}
