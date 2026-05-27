/**
 * Owner Business Component (Redesigned)
 * 
 * Shows business profile with actionable sections:
 * - Business Info (editable)
 * - Subscription Plan
 * - Uploaded Documents
 * - Usage Overview
 */

import { Component, inject, signal, OnInit, computed } from '@angular/core';

import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { marked } from 'marked';
import { BusinessService } from '@core/services/business.service';
import { ToastService } from '@core/services/toast.service';
import { DomainCatalogService } from '@core/services/domain-catalog.service';
import { DocumentUploadModalComponent } from '@shared/components/modals/document-upload-modal/document-upload-modal.component';
import { DocumentChatModalComponent } from '@shared/components/modals/document-chat-modal/document-chat-modal.component';
import { ResponsiveOverlayComponent } from '@shared/components/modals/responsive-overlay/responsive-overlay.component';
import { ConfirmDialogComponent } from '@shared/components/modals';
import { AuthService } from '@core/services/auth.service';
import { 
  Business, 
  BusinessStatus, 
  STATUS_CONFIGS,
  Project
} from '@core/models/business.model';
import { ProjectCardComponent } from '@shared/components/data-display/project-card/project-card.component';

@Component({
  selector: 'app-owner-business',
  standalone: true,
  imports: [RouterLink, FormsModule, DocumentUploadModalComponent, DocumentChatModalComponent, ProjectCardComponent, ResponsiveOverlayComponent, ConfirmDialogComponent],
  templateUrl: './owner-business.component.html',
  styleUrls: ['./owner-business.component.scss']
})
export class OwnerBusinessComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly toast = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly domainCatalog = inject(DomainCatalogService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly router = inject(Router);
  
  // Markdown cache — capped to prevent unbounded memory growth
  private markdownCache = new Map<string, SafeHtml>();
  private static readonly MAX_CACHE_SIZE = 100;
  business = signal<Business | null>(null);
  isLoading = signal(true);
  
  // Modals state
  showUploadModal = signal(false);
  selectedProjectId = signal<string | undefined>(undefined);
  
  showCreateProjectModal = signal(false);
  newProjectName = signal('');
  newProjectDesc = signal('');
  isCreatingProject = signal(false);

  showDeleteDocumentConfirm = signal(false);
  pendingDeleteDocumentId = signal('');
  pendingDeleteDocumentName = signal('');
  
  projects = signal<Project[]>([]);
  searchQuery = signal('');

  filteredProjects = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const allProjects = this.projects();
    
    if (!query) return allProjects;
    
    return allProjects.map(proj => {
      const projMatch = proj.name.toLowerCase().includes(query) || (proj.tags && proj.tags.some(t => t.toLowerCase().includes(query)));
      const matchingDocs = proj.documents.filter(d => d.name.toLowerCase().includes(query));
      
      if (projMatch) return proj;
      if (matchingDocs.length > 0) return { ...proj, documents: matchingDocs };
      return null;
    }).filter(p => p !== null) as Project[];
  });
  
  // Preview Modal state
  showPreviewModal = signal(false);
  previewContent = signal<string | null>(null);
  previewDocumentTitle = signal('');
  isPreviewLoading = signal(false);

  // Document Chat Modal state
  showDocumentChat = signal(false);
  chatDocumentId = signal('');
  chatDocumentName = signal('');

  hasBusiness = computed(() => !!this.business());
  
  businessInitials = computed(() => {
    const name = this.business()?.business_name || '';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'BZ';
  });
  
  businessCategory = computed(() => {
    const biz = this.business();
    if (!biz) return '';
    if (biz.subdomain) return this.domainCatalog.subdomainName(biz.domain, biz.subdomain);
    if (biz.domain) return this.domainCatalog.domainName(biz.domain);
    return biz.category || '';
  });
  
  statusLabel = computed(() => {
    const status = this.business()?.status;
    if (status === 'active' || status === 'live') return '✓ Active';
    if (status === 'suspended') return 'Suspended';
    return 'Active';
  });
  
  getDomainName(domainId: string): string {
    return this.domainCatalog.domainName(domainId);
  }
  
  formatDate(dateStr?: string): string {
    if (!dateStr) return '-';
    try {
      return new Date(dateStr).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return dateStr;
    }
  }
  
  ngOnInit(): void {
    this.loadBusiness();
    this.loadDocuments();
  }
  
  private loadBusiness(): void {
    this.isLoading.set(true);

    const user = this.authService.currentUser();
    if (!user?.business_id) {
      this.business.set(null);
      this.isLoading.set(false);
      return;
    }
    
    this.businessService.getMyBusiness().subscribe({
      next: (business) => {
        this.business.set(business);
        this.isLoading.set(false);
      },
      error: () => {
        this.business.set(null);
        this.isLoading.set(false);
      }
    });
  }
  
  private loadDocuments(): void {
    const user = this.authService.currentUser();
    if (!user?.business_id) return;

    this.businessService.getProjectsWithDocuments().subscribe({
      next: (projectsData: any[]) => {
        const mappedProjects: Project[] = projectsData.map(p => ({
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
        
        // Sort: default project always first
        mappedProjects.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));
        this.projects.set(mappedProjects);
      },
      error: () => {
        this.projects.set([]);
        this.toast.error({ title: 'Error', message: 'Failed to load projects' });
      }
    });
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

  onDocumentsUploaded(docs: {documentId: string; filename: string}[]): void {
    // Refresh documents list
    this.loadDocuments();
    this.showUploadModal.set(false);
    this.selectedProjectId.set(undefined);
  }

  // --- Project Creation ---
  openCreateProjectModal(): void {
    this.newProjectName.set('');
    this.newProjectDesc.set('');
    this.showCreateProjectModal.set(true);
  }

  createProject(): void {
    const name = this.newProjectName().trim();
    if (!name) return;

    this.isCreatingProject.set(true);
    this.businessService.createProject(name, this.newProjectDesc().trim()).subscribe({
      next: () => {
        this.toast.success({ title: 'Success', message: 'Project created' });
        this.showCreateProjectModal.set(false);
        this.isCreatingProject.set(false);
        this.loadDocuments(); // Refresh list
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

    this.businessService.deleteDocument(docId).subscribe({
      next: () => {
        this.loadDocuments();
        this.toast.success({ title: 'Deleted', message: 'Document deleted' });
      },
      error: () => {
        this.toast.error({ title: 'Error', message: 'Failed to delete document' });
      }
    });

    this.showDeleteDocumentConfirm.set(false);
    this.pendingDeleteDocumentId.set('');
    this.pendingDeleteDocumentName.set('');
  }

  deleteDocumentConfirmMessage(): string {
    return `Delete "${this.pendingDeleteDocumentName()}"? This action cannot be undone.`;
  }

  openDocumentChat(evt: {id: string, name: string}): void {
    this.chatDocumentId.set(evt.id);
    this.chatDocumentName.set(evt.name);
    this.showDocumentChat.set(true);
  }
  
  previewDocument(evt: {id: string, name: string}): void {
    this.previewDocumentTitle.set(evt.name);
    this.previewContent.set(null);
    this.isPreviewLoading.set(true);
    this.showPreviewModal.set(true);

    this.businessService.getDocumentParsedContent(evt.id).subscribe({
      next: (res) => {
        this.previewContent.set(res.content);
        this.isPreviewLoading.set(false);
      },
      error: () => {
        this.isPreviewLoading.set(false);
        this.toast.error({ title: 'Not Ready', message: 'Document is still processing or could not be loaded.' });
        this.showPreviewModal.set(false);
      }
    });
  }
  
  parseMarkdown(content: string | null): SafeHtml {
    if (!content) return '';
    const cached = this.markdownCache.get(content);
    if (cached) return cached;

    // Evict oldest entries when cache is full
    if (this.markdownCache.size >= OwnerBusinessComponent.MAX_CACHE_SIZE) {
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
