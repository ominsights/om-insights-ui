/**
 * Workspace Projects View
 * Manages projects and their documents — the core of the command center.
 * Extracted from the original OwnerBusinessComponent.
 */

import { Component, DestroyRef, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { marked } from 'marked';
import { BusinessService } from '@core/services/business.service';
import { ToastService } from '@core/services/toast.service';
import { AuthService } from '@core/services/auth.service';
import { Project } from '@core/models/business.model';
import { ProjectCardComponent } from '@shared/components/data-display/project-card/project-card.component';
import { DocumentUploadModalComponent } from '@shared/components/modals/document-upload-modal/document-upload-modal.component';
import { DocumentChatModalComponent } from '@shared/components/modals/document-chat-modal/document-chat-modal.component';
import { ResponsiveOverlayComponent } from '@shared/components/modals/responsive-overlay/responsive-overlay.component';
import { ConfirmDialogComponent } from '@shared/components/modals';

@Component({
  selector: 'app-workspace-projects',
  standalone: true,
  imports: [FormsModule, ProjectCardComponent, DocumentUploadModalComponent, DocumentChatModalComponent, ResponsiveOverlayComponent, ConfirmDialogComponent],
  templateUrl: './workspace-projects.component.html',
  styleUrls: ['./workspace-projects.component.scss']
})
export class WorkspaceProjectsComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly toast = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private markdownCache = new Map<string, SafeHtml>();
  private static readonly MAX_CACHE_SIZE = 100;

  projects = signal<Project[]>([]);
  searchQuery = signal('');
  isLoading = signal(true);
  loadError = signal<string | null>(null);

  // Modals
  showUploadModal = signal(false);
  selectedProjectId = signal<string | undefined>(undefined);
  showCreateProjectModal = signal(false);
  newProjectName = signal('');
  newProjectDesc = signal('');
  isCreatingProject = signal(false);

  // Preview
  showPreviewModal = signal(false);
  previewContent = signal<string | null>(null);
  previewDocumentTitle = signal('');
  isPreviewLoading = signal(false);

  // Document Chat
  showDocumentChat = signal(false);
  chatDocumentId = signal('');
  chatDocumentName = signal('');

  showDeleteDocumentConfirm = signal(false);
  pendingDeleteDocumentId = signal('');
  pendingDeleteDocumentName = signal('');

  showDeleteProjectConfirm = signal(false);
  pendingDeleteProjectId = signal('');
  pendingDeleteProjectName = signal('');

  filteredProjects = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const all = this.projects();
    if (!query) return all;

    return all.map(proj => {
      const projMatch = proj.name.toLowerCase().includes(query) ||
        (proj.tags && proj.tags.some(t => t.toLowerCase().includes(query)));
      const matchingDocs = proj.documents.filter(d => d.name.toLowerCase().includes(query));
      if (projMatch) return proj;
      if (matchingDocs.length > 0) return { ...proj, documents: matchingDocs };
      return null;
    }).filter(p => p !== null) as Project[];
  });

  ngOnInit(): void {
    this.loadProjects();
  }

  loadProjects(): void {
    this.isLoading.set(true);
    this.loadError.set(null);
    const user = this.authService.currentUser();
    if (!user?.business_id) {
      this.isLoading.set(false);
      return;
    }

    this.businessService.getProjectsWithDocuments().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data: any[]) => {
        const mapped: Project[] = data.map(p => ({
          id: p.id,
          name: p.name,
          description: p.description,
          tags: p.tags,
          isDefault: p.is_default || false,
          updatedAt: this.formatDate(p.updated_at || p.updatedAt),
          documents: (p.documents || []).map((d: any) => ({
            id: d.document_id || d.id,
            name: d.filename || d.name,
            size: this.formatFileSize(d.size_bytes || d.size),
            uploadedAt: this.formatDate(d.created_at || d.uploadedAt),
            status: d.status || d.processing_status || 'ready',
            processingError: d.processing_error || d.processingError || null
          }))
        }));
        mapped.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));
        this.projects.set(mapped);
        this.loadError.set(null);
        this.isLoading.set(false);
      },
      error: () => {
        this.projects.set([]);
        this.loadError.set('Projects could not be loaded. Check your connection and try again.');
        this.isLoading.set(false);
        this.toast.error({ title: 'Error', message: 'Failed to load projects' });
      }
    });
  }

  private formatDate(dateStr?: string): string {
    if (!dateStr) return '-';
    try {
      return new Date(dateStr).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch { return dateStr; }
  }

  private formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  openUploadModal(projectId?: string): void {
    this.selectedProjectId.set(projectId);
    this.showUploadModal.set(true);
  }

  onDocumentsUploaded(): void {
    this.loadProjects();
    this.showUploadModal.set(false);
    this.selectedProjectId.set(undefined);
  }

  openCreateProjectModal(): void {
    this.newProjectName.set('');
    this.newProjectDesc.set('');
    this.showCreateProjectModal.set(true);
  }

  createProject(): void {
    const name = this.newProjectName().trim();
    if (!name) return;
    this.isCreatingProject.set(true);
    this.businessService.createProject(name, this.newProjectDesc().trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.success({ title: 'Success', message: 'Project created' });
        this.showCreateProjectModal.set(false);
        this.isCreatingProject.set(false);
        this.loadProjects();
      },
      error: () => {
        this.toast.error({ title: 'Error', message: 'Failed to create project' });
        this.isCreatingProject.set(false);
      }
    });
  }

  deleteDocument(docId: string): void {
    const documentName = this.projects()
      .flatMap(project => project.documents)
      .find(doc => doc.id === docId)?.name ?? 'this document';
    this.pendingDeleteDocumentId.set(docId);
    this.pendingDeleteDocumentName.set(documentName);
    this.showDeleteDocumentConfirm.set(true);
  }

  confirmDeleteDocument(): void {
    const docId = this.pendingDeleteDocumentId();
    if (!docId) {
      this.showDeleteDocumentConfirm.set(false);
      return;
    }

    this.businessService.deleteDocument(docId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.loadProjects(); this.toast.success({ title: 'Deleted', message: 'Document deleted' }); },
      error: () => this.toast.error({ title: 'Error', message: 'Failed to delete document' })
    });

    this.showDeleteDocumentConfirm.set(false);
    this.pendingDeleteDocumentId.set('');
    this.pendingDeleteDocumentName.set('');
  }

  cancelDeleteDocument(): void {
    this.showDeleteDocumentConfirm.set(false);
    this.pendingDeleteDocumentId.set('');
    this.pendingDeleteDocumentName.set('');
  }

  deleteProject(projectId: string): void {
    const project = this.projects().find(p => p.id === projectId);
    if (!project) {
      return;
    }

    this.pendingDeleteProjectId.set(project.id);
    this.pendingDeleteProjectName.set(project.name);
    this.showDeleteProjectConfirm.set(true);
  }

  confirmDeleteProject(): void {
    const projectId = this.pendingDeleteProjectId();
    if (!projectId) {
      this.showDeleteProjectConfirm.set(false);
      return;
    }

    this.businessService.deleteProject(projectId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.loadProjects(); this.toast.success({ title: 'Deleted', message: 'Project deleted' }); },
      error: () => this.toast.error({ title: 'Error', message: 'Failed to delete project' })
    });

    this.showDeleteProjectConfirm.set(false);
    this.pendingDeleteProjectId.set('');
    this.pendingDeleteProjectName.set('');
  }

  cancelDeleteProject(): void {
    this.showDeleteProjectConfirm.set(false);
    this.pendingDeleteProjectId.set('');
    this.pendingDeleteProjectName.set('');
  }

  deleteDocumentConfirmMessage(): string {
    return `Delete "${this.pendingDeleteDocumentName()}"? This action cannot be undone.`;
  }

  deleteProjectConfirmMessage(): string {
    return `Delete "${this.pendingDeleteProjectName()}"? All associated documents will also be deleted.`;
  }

  openDocumentChat(evt: { id: string; name: string }): void {
    this.chatDocumentId.set(evt.id);
    this.chatDocumentName.set(evt.name);
    this.showDocumentChat.set(true);
  }

  previewDocument(evt: { id: string; name: string }): void {
    this.previewDocumentTitle.set(evt.name);
    this.previewContent.set(null);
    this.isPreviewLoading.set(true);
    this.showPreviewModal.set(true);

    this.businessService.getDocumentParsedContent(evt.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => { this.previewContent.set(res.content); this.isPreviewLoading.set(false); },
      error: () => {
        this.isPreviewLoading.set(false);
        this.toast.error({ title: 'Not Ready', message: 'Document is still processing.' });
        this.showPreviewModal.set(false);
      }
    });
  }

  parseMarkdown(content: string | null): SafeHtml {
    if (!content) return '';
    const cached = this.markdownCache.get(content);
    if (cached) return cached;
    if (this.markdownCache.size >= WorkspaceProjectsComponent.MAX_CACHE_SIZE) {
      const firstKey = this.markdownCache.keys().next().value;
      if (firstKey !== undefined) this.markdownCache.delete(firstKey);
    }
    const html = marked.parse(content, { async: false, breaks: true }) as string;
    const safe = this.sanitizer.bypassSecurityTrustHtml(html);
    this.markdownCache.set(content, safe);
    return safe;
  }

  chatWithProject(projectId: string): void {
    const project = this.projects().find(p => p.id === projectId);
    if (!project) {
      this.toast.error({ title: 'Project not found', message: 'Refresh projects and try again.' });
      return;
    }
    this.router.navigate(['/my/chat'], {
      queryParams: {
        project_id: project.id,
        project_title: project.name,
        project_documents: project.documents.length,
      },
    });
  }
}
