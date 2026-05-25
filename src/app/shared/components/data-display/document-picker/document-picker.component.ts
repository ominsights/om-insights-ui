/**
 * Document Picker Component
 * Inline document search and selection for the chat input area.
 * Shows recent documents by default, with search across all uploaded docs.
 */
import { Component, inject, signal, computed, input, output, effect, ChangeDetectionStrategy, DestroyRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged, switchMap, of } from 'rxjs';
import { BusinessService } from '@core/services/business.service';
import { DocumentSearchResult } from '@core/models';
import {
  ChevronRight,
  FileText,
  Loader2,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  Search,
  X,
} from 'lucide-angular';

interface RecentDocumentListItem {
  document_id?: string;
  _id?: string;
  filename: string;
  project_name?: string | null;
  uploaded_at?: string;
  created_at?: string;
  size_bytes?: number;
  file_size?: number;
  status: string;
}

@Component({
  selector: 'app-document-picker',
  standalone: true,
  imports: [FormsModule, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({ ChevronRight, FileText, Loader2, Search, X }),
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './document-picker.component.html',
})
export class DocumentPickerComponent {
  private readonly businessService = inject(BusinessService);
  private readonly destroyRef = inject(DestroyRef);
  private hasRequestedRecentDocuments = false;

  // Inputs/Outputs
  readonly visible = input<boolean>(false);
  readonly documentSelected = output<{ document_id: string; filename: string }>();
  readonly documentRemoved = output<void>();

  // State
  readonly searchQuery = signal('');
  readonly searchResults = signal<DocumentSearchResult[]>([]);
  readonly recentDocuments = signal<DocumentSearchResult[]>([]);
  readonly selectedDocument = signal<{ document_id: string; filename: string } | null>(null);
  readonly isSearching = signal(false);
  readonly isLoadingRecent = signal(false);
  readonly showResults = computed(() => this.searchQuery().length >= 2);

  // Search debounce
  private readonly searchSubject = new Subject<string>();

  constructor() {
    // Load recent docs when picker becomes visible
    effect(() => {
      if (!this.visible()) {
        this.hasRequestedRecentDocuments = false;
        return;
      }

      if (!this.hasRequestedRecentDocuments && this.recentDocuments().length === 0 && !this.selectedDocument()) {
        this.hasRequestedRecentDocuments = true;
        queueMicrotask(() => this.loadRecentDocuments());
      }
    }, { allowSignalWrites: true });

    // Debounced search
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(q => {
        if (q.length < 2) {
          this.searchResults.set([]);
          this.isSearching.set(false);
          return of(null);
        }
        this.isSearching.set(true);
        return this.businessService.searchDocuments(q);
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (res) => {
        if (res) {
          this.searchResults.set(res.documents);
        }
        this.isSearching.set(false);
      },
      error: () => {
        this.isSearching.set(false);
        this.searchResults.set([]);
      }
    });
  }

  onSearchInput(query: string): void {
    this.searchQuery.set(query);
    this.searchSubject.next(query);
  }

  selectDocument(doc: DocumentSearchResult): void {
    if (!this.isDocumentReady(doc)) return;
    const selected = { document_id: doc.document_id, filename: doc.filename };
    this.selectedDocument.set(selected);
    this.documentSelected.emit(selected);
    this.searchQuery.set('');
    this.searchResults.set([]);
  }

  removeDocument(): void {
    this.selectedDocument.set(null);
    this.documentRemoved.emit();
  }

  isDocumentReady(doc: Pick<DocumentSearchResult, 'status'>): boolean {
    return ['processed', 'completed'].includes(String(doc.status || '').toLowerCase());
  }

  documentStatusLabel(doc: Pick<DocumentSearchResult, 'status'>): string {
    const status = String(doc.status || '').toLowerCase();
    if (status === 'failed') return 'Processing failed';
    if (status === 'processing' || status === 'queued' || status === 'uploaded') return 'Processing';
    return 'Not ready';
  }

  formatFileSize(bytes: number | null | undefined): string {
    const value = Number(bytes || 0);
    if (!value || Number.isNaN(value)) return '';
    if (value < 1024) return value + ' B';
    if (value < 1024 * 1024) return (value / 1024).toFixed(1) + ' KB';
    return (value / (1024 * 1024)).toFixed(1) + ' MB';
  }

  formatDate(dateStr: string | null | undefined): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  private loadRecentDocuments(): void {
    this.isLoadingRecent.set(true);
    this.businessService.getDocuments(1, 5).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (res) => {
        const docs: DocumentSearchResult[] = ((res.documents || []) as RecentDocumentListItem[])
          .map(d => ({
            document_id: d.document_id || d._id || '',
            filename: d.filename,
            project_name: d.project_name || null,
            uploaded_at: d.uploaded_at || d.created_at || '',
            file_size: d.size_bytes || d.file_size || 0,
            status: d.status,
          }))
          .filter(d => d.document_id.length > 0);
        this.recentDocuments.set(docs);
        this.isLoadingRecent.set(false);
      },
      error: () => {
        this.isLoadingRecent.set(false);
      }
    });
  }
}
