import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY } from 'rxjs';
import { catchError, distinctUntilChanged, map, switchMap, tap } from 'rxjs/operators';
import { BusinessService } from '@core/services/business.service';
import { LegalMatterStore } from '../../stores/legal-matter.store';
import type { LegalMatterDocumentRole } from '../../models/legal-matter.model';
import {
  latestTimelineOrderText,
  legalCourtBriefActions,
  legalCourtBriefAskAiParams,
  legalCourtBriefLastOrder,
  sortCourtBriefDocuments,
} from '../../presentation/legal-court-brief.util';

interface BriefDocument {
  id: string;
  name: string;
  projectId: string;
  status?: string | null;
}

@Component({
  selector: 'app-legal-court-day-brief',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './legal-court-day-brief.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalCourtDayBriefComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly businessService = inject(BusinessService);
  private readonly destroyRef = inject(DestroyRef);
  readonly store = inject(LegalMatterStore);

  readonly routeMatterId = signal<string | null>(null);
  readonly matter = computed(() => {
    const matter = this.store.selectedMatter();
    const routeMatterId = this.routeMatterId();
    return matter && routeMatterId && matter.matter_id === routeMatterId ? matter : null;
  });
  readonly detailLoadError = signal<string | null>(null);
  readonly documents = signal<BriefDocument[]>([]);
  readonly documentsLoading = signal(false);

  readonly courtHeader = computed(() => {
    const matter = this.matter();
    if (!matter) {
      return null;
    }
    return {
      title: matter.title,
      cnr: matter.cnr_number || null,
      court: matter.court_name || 'Court not set',
      judges: matter.judges?.length ? matter.judges.join(', ') : null,
    };
  });
  readonly lastOrderSummary = computed(() =>
    legalCourtBriefLastOrder(this.store.readinessPacket())
    || latestTimelineOrderText(this.store.timeline())
  );
  readonly preparationActions = computed(() => legalCourtBriefActions(this.store.readinessPacket()));
  readonly linkedDocuments = computed(() => {
    const matter = this.matter();
    if (!matter) {
      return [];
    }
    const linkedIds = new Set(matter.linked_document_ids ?? []);
    return sortCourtBriefDocuments(
      this.documents().filter(document => linkedIds.has(document.id)),
      documentId => this.documentRole(documentId),
    ).slice(0, 3);
  });
  readonly askAiParams = computed(() => {
    const matter = this.matter();
    return matter ? legalCourtBriefAskAiParams(matter) : {};
  });
  readonly loading = computed(() =>
    this.store.isLoading() || this.store.isReadinessLoading() || this.store.isIntelligenceLoading()
  );

  ngOnInit(): void {
    this.loadDocuments();
    this.route.paramMap.pipe(
      map(params => params.get('matterId')),
      distinctUntilChanged(),
      switchMap(matterId => {
        if (!matterId) {
          void this.router.navigate(['/my/business/vertical/legal/matters']);
          return EMPTY;
        }
        this.routeMatterId.set(matterId);
        this.store.clearMatterDetail();
        this.detailLoadError.set(null);
        return this.store.loadMatter(matterId).pipe(
          tap(matter => {
            this.store.loadMatterWorkflows(matter.matter_id);
            this.store.loadLatestReadinessPacket(matter.matter_id);
            this.store.loadMatterIntelligence(matter.matter_id);
          }),
          catchError(() => {
            this.detailLoadError.set('Matter details could not be loaded.');
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
  }

  retry(): void {
    const matterId = this.route.snapshot.paramMap.get('matterId');
    if (matterId) {
      this.routeMatterId.set(matterId);
      this.store.clearMatterDetail();
      this.detailLoadError.set(null);
      this.store.loadMatter(matterId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: matter => {
          this.store.loadMatterWorkflows(matter.matter_id);
          this.store.loadLatestReadinessPacket(matter.matter_id);
          this.store.loadMatterIntelligence(matter.matter_id);
        },
        error: () => this.detailLoadError.set('Matter details could not be loaded.'),
      });
    }
  }

  documentRole(documentId: string): LegalMatterDocumentRole {
    const link = this.matter()?.linked_document_links?.find(item => item.document_id === documentId);
    return link?.role ?? 'other';
  }

  documentRoleLabel(role: LegalMatterDocumentRole): string {
    if (role === 'order') return 'Order';
    if (role === 'pleading') return 'Pleading';
    if (role === 'evidence') return 'Evidence';
    if (role === 'correspondence') return 'Correspondence';
    if (role === 'note') return 'Note';
    return 'Other';
  }

  private loadDocuments(): void {
    this.documentsLoading.set(true);
    this.businessService.getProjectsWithDocuments().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: projects => {
        const documents: BriefDocument[] = [];
        for (const project of projects ?? []) {
          const projectId = project.id;
          for (const document of project.documents ?? []) {
            if (document.id && document.name && projectId) {
              documents.push({ id: document.id, name: document.name, projectId, status: document.status ?? '' });
            }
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
}
