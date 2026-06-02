/**
 * Workspace Documents View
 * Flat document browser across all projects with search, filter, upload.
 */

import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BusinessService } from '@core/services/business.service';
import { AuthService } from '@core/services/auth.service';
import { ToastService } from '@core/services/toast.service';
import { DocumentUploadModalComponent } from '@shared/components/modals/document-upload-modal/document-upload-modal.component';
import { DocumentChatModalComponent } from '@shared/components/modals/document-chat-modal/document-chat-modal.component';
import { ConfirmDialogComponent } from '@shared/components/modals';
import { readableDocumentIssue } from '@shared/utils/document-issue.util';

interface FlatDocument {
  id: string;
  name: string;
  projectName: string;
  projectId: string;
  size: string;
  uploadedAt: string;
  status: string;
  processingError?: string | null;
}

@Component({
  selector: 'app-workspace-documents',
  standalone: true,
  imports: [FormsModule, DocumentUploadModalComponent, DocumentChatModalComponent, ConfirmDialogComponent],
  templateUrl: './workspace-documents.component.html',
  styleUrls: ['./workspace-documents.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class WorkspaceDocumentsComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  documents = signal<FlatDocument[]>([]);
  searchQuery = signal('');
  isLoading = signal(true);
  loadError = signal<string | null>(null);

  showUploadModal = signal(false);
  showDocumentChat = signal(false);
  chatDocumentId = signal('');
  chatDocumentName = signal('');

  showDeleteDocumentConfirm = signal(false);
  pendingDeleteDocumentId = signal('');
  pendingDeleteDocumentName = signal('');

  filteredDocuments = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const all = this.documents();
    if (!q) return all;
    return all.filter(d =>
      d.name.toLowerCase().includes(q) || d.projectName.toLowerCase().includes(q)
    );
  });

  totalCount = computed(() => this.documents().length);

  ngOnInit(): void {
    this.loadDocuments();
  }

  loadDocuments(): void {
    this.isLoading.set(true);
    this.loadError.set(null);
    const user = this.authService.currentUser();
    if (!user?.business_id) { this.isLoading.set(false); return; }

    this.businessService.getProjectsWithDocuments().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (projects: any[]) => {
        const flat: FlatDocument[] = [];
        for (const p of projects) {
          for (const d of (p.documents || [])) {
            flat.push({
              id: d.document_id || d.id,
              name: d.filename || d.name,
              projectName: p.name,
              projectId: p.id,
              size: this.formatSize(d.size_bytes || 0),
              uploadedAt: this.formatDate(d.created_at),
              status: this.normalizeStatus(d.status || d.processing_status || 'ready'),
              processingError: d.processing_error || d.processingError || null
            });
          }
        }
        flat.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
        this.documents.set(flat);
        this.loadError.set(null);
        this.isLoading.set(false);
      },
      error: () => {
        this.documents.set([]);
        this.loadError.set('Documents could not be loaded. Check your connection and try again.');
        this.isLoading.set(false);
      }
    });
  }

  private formatSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  private formatDate(dateStr?: string): string {
    if (!dateStr) return '';
    try { return new Date(dateStr).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }); }
    catch { return dateStr; }
  }

  openUpload(): void { this.showUploadModal.set(true); }

  onUploaded(): void {
    this.showUploadModal.set(false);
    this.loadDocuments();
  }

  openChat(doc: FlatDocument): void {
    if (!this.canChat(doc)) {
      this.toast.info({
        title: 'Document not ready',
        message: 'This document is still processing or needs attention before Ask AI can use it.'
      });
      return;
    }
    this.chatDocumentId.set(doc.id);
    this.chatDocumentName.set(doc.name);
    this.showDocumentChat.set(true);
  }

  deleteDocument(doc: FlatDocument): void {
    this.pendingDeleteDocumentId.set(doc.id);
    this.pendingDeleteDocumentName.set(doc.name);
    this.showDeleteDocumentConfirm.set(true);
  }

  cancelDeleteDocument(): void {
    this.showDeleteDocumentConfirm.set(false);
    this.pendingDeleteDocumentId.set('');
    this.pendingDeleteDocumentName.set('');
  }

  confirmDeleteDocument(): void {
    const docId = this.pendingDeleteDocumentId();
    if (!docId) {
      this.showDeleteDocumentConfirm.set(false);
      return;
    }

    this.businessService.deleteDocument(docId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.loadDocuments(); this.toast.success({ title: 'Deleted', message: 'Document removed' }); },
      error: () => this.toast.error({ title: 'Error', message: 'Failed to delete' })
    });

    this.showDeleteDocumentConfirm.set(false);
    this.pendingDeleteDocumentId.set('');
    this.pendingDeleteDocumentName.set('');
  }

  deleteDocumentConfirmMessage(): string {
    return `Delete "${this.pendingDeleteDocumentName()}"? This action cannot be undone.`;
  }

  getFileIcon(name: string): string {
    if (name.endsWith('.pdf')) return '📄';
    if (name.endsWith('.docx') || name.endsWith('.doc')) return '📝';
    if (name.endsWith('.xlsx') || name.endsWith('.xls')) return '📊';
    return '📎';
  }

  canChat(doc: FlatDocument): boolean {
    return this.isReadyStatus(doc.status);
  }

  documentAttentionMessage(doc: FlatDocument): string {
    if (this.isProcessingStatus(doc.status)) {
      return 'Document text is being prepared.';
    }
    if (!this.isFailedStatus(doc.status)) {
      return 'Document text is not available yet.';
    }
    return readableDocumentIssue(doc.processingError, doc.name);
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'ready':
      case 'completed':
      case 'processed':
        return 'Ready';
      case 'uploaded':
        return 'Queued';
      case 'processing':
      case 'queued':
      case 'pending':
        return 'Processing';
      case 'failed':
      case 'error':
        return 'Text unavailable';
      default:
        return 'Unknown';
    }
  }

  getStatusClass(status: string): string {
    if (this.isReadyStatus(status)) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-100';
    }
    if (this.isProcessingStatus(status)) {
      return 'bg-sky-50 text-sky-700 border-sky-100';
    }
    if (!this.isFailedStatus(status)) {
      return 'bg-slate-50 text-slate-700 border-slate-100';
    }
    return 'bg-rose-50 text-rose-700 border-rose-100';
  }

  private normalizeStatus(status: string): string {
    return (status || 'ready').toLowerCase().trim();
  }

  private isReadyStatus(status: string): boolean {
    return ['ready', 'completed', 'processed'].includes(status);
  }

  isProcessingStatus(status: string): boolean {
    return ['uploaded', 'processing', 'queued', 'pending'].includes(this.normalizeStatus(status));
  }

  isFailedStatus(status: string): boolean {
    return ['failed', 'error'].includes(this.normalizeStatus(status));
  }
}
