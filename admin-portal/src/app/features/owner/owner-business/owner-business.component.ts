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
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { marked } from 'marked';
import { BusinessService } from '../../../core/services/business.service';
import { ToastService } from '../../../core/services/toast.service';
import { DocumentUploadModalComponent } from '../../../shared/components/document-upload-modal/document-upload-modal.component';
import { DocumentChatModalComponent } from '../../../shared/components/document-chat-modal/document-chat-modal.component';
import { AuthService } from '../../../core/services/auth.service';
import { 
  Business, 
  BusinessStatus, 
  STATUS_CONFIGS,
  getDomainName,
  getSubdomainName 
} from '../../../core/models/business.model';

@Component({
  selector: 'app-owner-business',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, DocumentUploadModalComponent, DocumentChatModalComponent],
  templateUrl: './owner-business.component.html',
  styleUrls: ['./owner-business.component.scss']
})
export class OwnerBusinessComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly toast = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly sanitizer = inject(DomSanitizer);
  
  // Markdown cache
  private markdownCache = new Map<string, SafeHtml>();
  
  business = signal<Business | null>(null);
  isLoading = signal(true);
  isEditing = signal(false);
  isSaving = signal(false);
  showUploadModal = signal(false);
  documents = signal<Array<{id: string; name: string; size: string; uploadedAt: string}>>([]);
  
  // Preview Modal state
  showPreviewModal = signal(false);
  previewContent = signal<string | null>(null);
  previewDocumentTitle = signal('');
  isPreviewLoading = signal(false);

  // Document Chat Modal state
  showDocumentChat = signal(false);
  chatDocumentId = signal('');
  chatDocumentName = signal('');
  
  editForm = {
    business_name: '',
    city: '',
    area: '',
    address: '',
    phone: '',
    email: '',
    website: ''
  };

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
  
  usageStats = computed(() => {
    // TODO: Get real stats from API
    return {
      queries: 47,
      queriesPercent: 47,
      documents: 3,
      documentsPercent: 6,
      storage: '156 MB',
      storagePercent: 1.5
    };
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

    this.businessService.getDocuments().subscribe({
      next: (result) => {
        const docs = result.documents.map(doc => ({
          id: doc.document_id,
          name: doc.filename,
          size: this.formatFileSize(doc.size_bytes),
          uploadedAt: this.formatDate(doc.created_at)
        }));
        this.documents.set(docs);
      },
      error: () => {
        // Silently fail - documents section will show empty state
      }
    });
  }
  
  private formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }
  
  startEditing(): void {
    const biz = this.business();
    if (!biz) return;
    
    this.editForm = {
      business_name: biz.business_name || '',
      city: biz.location?.city || '',
      area: biz.location?.area || '',
      address: biz.location?.address || '',
      phone: biz.contact?.phone || '',
      email: biz.contact?.email || '',
      website: biz.contact?.website || ''
    };
    
    this.isEditing.set(true);
  }
  
  cancelEditing(): void {
    this.isEditing.set(false);
  }
  
  saveChanges(): void {
    this.isSaving.set(true);
    
    this.businessService.updateMyBusiness(this.editForm).subscribe({
      next: (updated) => {
        this.business.set(updated);
        this.isEditing.set(false);
        this.isSaving.set(false);
        this.toast.success({ title: 'Saved', message: 'Business information updated' });
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toast.error({ title: 'Error', message: 'Failed to save changes' });
      }
    });
  }
  
  onDocumentsUploaded(docs: {documentId: string; filename: string}[]): void {
    // Refresh documents list
    this.loadDocuments();
    this.showUploadModal.set(false);
  }
  
  deleteDocument(docId: string): void {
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

  openDocumentChat(docId: string, docName: string): void {
    this.chatDocumentId.set(docId);
    this.chatDocumentName.set(docName);
    this.showDocumentChat.set(true);
  }
  
  previewDocument(docId: string, docName: string): void {
    this.previewDocumentTitle.set(docName);
    this.previewContent.set(null);
    this.isPreviewLoading.set(true);
    this.showPreviewModal.set(true);

    this.businessService.getDocumentParsedContent(docId).subscribe({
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

    const html = marked.parse(content, { async: false, breaks: true }) as string;
    const safe = this.sanitizer.bypassSecurityTrustHtml(html);
    this.markdownCache.set(content, safe);
    return safe;
  }
}
