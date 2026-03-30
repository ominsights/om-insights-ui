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

import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { marked } from 'marked';
import { BusinessService } from '@core/services/business.service';
import { ToastService } from '@core/services/toast.service';
import { DocumentUploadModalComponent } from '@shared/components/modals/document-upload-modal/document-upload-modal.component';
import { DocumentChatModalComponent } from '@shared/components/modals/document-chat-modal/document-chat-modal.component';
import { AuthService } from '@core/services/auth.service';
import { 
  Business, 
  BusinessStatus, 
  STATUS_CONFIGS,
  getDomainName,
  getSubdomainName,
  Project
} from '@core/models/business.model';
import { ProjectCardComponent } from '@shared/components/data-display/project-card/project-card.component';

@Component({
  selector: 'app-owner-business',
  standalone: true,
  imports: [RouterLink, FormsModule, DocumentUploadModalComponent, DocumentChatModalComponent, ProjectCardComponent],
  templateUrl: './owner-business.component.html',
  styleUrls: ['./owner-business.component.scss']
})
export class OwnerBusinessComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly toast = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly sanitizer = inject(DomSanitizer);
  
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
    if (biz.subdomain) return getSubdomainName(biz.domain, biz.subdomain);
    if (biz.domain) return getDomainName(biz.domain);
    return biz.category || '';
  });
  
  statusLabel = computed(() => {
    const status = this.business()?.status;
    if (status === 'active' || status === 'live') return '✓ Active';
    if (status === 'suspended') return 'Suspended';
    return 'Active';
  });
  
  usageStats = signal({
    queries: 0,
    queriesPercent: 0,
    documents: 0,
    documentsPercent: 0,
    storage: '0 MB',
    storagePercent: 0
  });
  
  getDomainName = getDomainName;
  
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
    this.loadUsageStats();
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
            uploadedAt: this.formatDate(d.created_at || d.uploadedAt)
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
  
  private loadUsageStats(): void {
    this.businessService.getStorageUsage().subscribe({
      next: (data) => {
        const storageMB = data.storage_used_bytes / (1024 * 1024);
        const maxStorageGB = 10; // Plan limit
        const maxDocs = 50; // Plan limit
        this.usageStats.set({
          queries: 0,
          queriesPercent: 0,
          documents: data.documents_count,
          documentsPercent: Math.min(100, (data.documents_count / maxDocs) * 100),
          storage: storageMB < 1 ? (data.storage_used_bytes / 1024).toFixed(1) + ' KB' : storageMB.toFixed(1) + ' MB',
          storagePercent: Math.min(100, (storageMB / (maxStorageGB * 1024)) * 100)
        });
      },
      error: () => {} // Silently fail — usage stats are non-critical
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
    if (!window.confirm('Are you sure you want to delete this case file?')) {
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
    this.toast.info({ title: 'Coming Soon', message: 'Project-level AI Chat is currently in Beta and will be available shortly.' });
  }
}
