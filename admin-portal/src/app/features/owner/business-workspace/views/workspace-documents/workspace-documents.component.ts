/**
 * Workspace Documents View
 * Flat document browser across all projects with search, filter, upload.
 */

import { Component, DestroyRef, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BusinessService } from '@core/services/business.service';
import { AuthService } from '@core/services/auth.service';
import { ToastService } from '@core/services/toast.service';
import { DocumentUploadModalComponent } from '@shared/components/modals/document-upload-modal/document-upload-modal.component';
import { DocumentChatModalComponent } from '@shared/components/modals/document-chat-modal/document-chat-modal.component';

interface FlatDocument {
  id: string;
  name: string;
  projectName: string;
  projectId: string;
  size: string;
  uploadedAt: string;
}

@Component({
  selector: 'app-workspace-documents',
  standalone: true,
  imports: [FormsModule, DocumentUploadModalComponent, DocumentChatModalComponent],
  templateUrl: './workspace-documents.component.html',
  styleUrls: ['./workspace-documents.component.scss']
})
export class WorkspaceDocumentsComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  documents = signal<FlatDocument[]>([]);
  searchQuery = signal('');
  isLoading = signal(true);

  showUploadModal = signal(false);
  showDocumentChat = signal(false);
  chatDocumentId = signal('');
  chatDocumentName = signal('');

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

  private loadDocuments(): void {
    this.isLoading.set(true);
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
              uploadedAt: this.formatDate(d.created_at)
            });
          }
        }
        flat.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
        this.documents.set(flat);
        this.isLoading.set(false);
      },
      error: () => { this.isLoading.set(false); }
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
    this.chatDocumentId.set(doc.id);
    this.chatDocumentName.set(doc.name);
    this.showDocumentChat.set(true);
  }

  deleteDocument(doc: FlatDocument): void {
    if (!window.confirm(`Delete "${doc.name}"?`)) return;
    this.businessService.deleteDocument(doc.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.loadDocuments(); this.toast.success({ title: 'Deleted', message: 'Document removed' }); },
      error: () => this.toast.error({ title: 'Error', message: 'Failed to delete' })
    });
  }

  getFileIcon(name: string): string {
    if (name.endsWith('.pdf')) return '📄';
    if (name.endsWith('.docx') || name.endsWith('.doc')) return '📝';
    if (name.endsWith('.xlsx') || name.endsWith('.xls')) return '📊';
    return '📎';
  }
}
