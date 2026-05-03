import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BusinessService } from '@core/services/business.service';
import { ToastService } from '@core/services/toast.service';
import { LegalMatterFormComponent } from '../../components/legal-matter-form/legal-matter-form.component';
import {
  CLIENT_ROLE_OPTIONS,
  COURT_TYPE_OPTIONS,
  LegalMatter,
  LegalMatterFormPayload,
  MATTER_STATUS_OPTIONS,
  MATTER_TYPE_OPTIONS,
  UpdateLegalMatterPayload,
  labelForOption,
} from '../../models/legal-matter.model';
import { LegalMatterStore } from '../../stores/legal-matter.store';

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

@Component({
  selector: 'app-legal-matter-detail',
  standalone: true,
  imports: [FormsModule, RouterLink, NgClass, LegalMatterFormComponent],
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

  readonly isEditing = signal(false);
  readonly documents = signal<MatterDocument[]>([]);
  readonly linkedDocumentIds = signal<Set<string>>(new Set<string>());
  readonly documentsLoading = signal(false);
  readonly documentSearch = signal('');

  readonly linkedDocuments = computed(() => this.documents().filter(document => this.linkedDocumentIds().has(document.id)));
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
      void this.router.navigate(['/my/business/vertical/legal']);
      return;
    }

    this.loadMatter(matterId);
    this.loadDocuments();
  }

  loadMatter(matterId: string): void {
    this.store.loadMatter(matterId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: matter => {
        this.linkedDocumentIds.set(new Set(matter.linked_document_ids));
      },
      error: () => {
        this.toast.error({ title: 'Matter not found', message: 'The legal matter could not be opened.' });
        void this.router.navigate(['/my/business/vertical/legal']);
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

    this.store.updateMatter(matter.matter_id, {
      linked_document_ids: Array.from(this.linkedDocumentIds()),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updatedMatter => {
        this.linkedDocumentIds.set(new Set(updatedMatter.linked_document_ids));
        this.toast.success({ title: 'Documents linked', message: 'Matter document links updated.' });
      },
      error: () => {
        this.toast.error({ title: 'Could not link documents', message: 'Please try again.' });
      },
    });
  }

  deleteMatter(): void {
    const matter = this.matter();
    if (!matter || !window.confirm(`Archive "${matter.title}"?`)) {
      return;
    }

    this.store.deleteMatter(matter.matter_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.success({ title: 'Matter archived', message: 'The matter was removed from the active list.' });
        void this.router.navigate(['/my/business/vertical/legal']);
      },
      error: () => {
        this.toast.error({ title: 'Could not archive matter', message: 'Please try again.' });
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

  documentCheckboxId(documentId: string): string {
    return `matter-document-${documentId}`;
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
