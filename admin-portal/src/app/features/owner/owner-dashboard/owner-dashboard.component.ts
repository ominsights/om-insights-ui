/**
 * Owner Dashboard Component
 * Dashboard with tool catalog and Ask AI integration
 */

import { Component, inject, computed, OnInit, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { BusinessService } from '../../../core/services/business.service';
import { ToolService } from '../../../core/services/tool.service';
import { ToastService } from '../../../core/services/toast.service';
import { ToolRequestFormComponent } from '../../../shared/components/tool-request-form/tool-request-form.component';
import { DocumentUploadModalComponent } from '../../../shared/components/document-upload-modal/document-upload-modal.component';
import { Business, getDomainName, getSubdomainName } from '../../../core/models/business.model';
import { Tool, getTierBadgeClass, getToolCategoryIcon } from '../../../core/models/tool.model';

@Component({
  selector: 'app-owner-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    ToolRequestFormComponent,
    DocumentUploadModalComponent
  ],
  templateUrl: './owner-dashboard.component.html',
  styleUrls: ['./owner-dashboard.component.scss']
})
export class OwnerDashboardComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly businessService = inject(BusinessService);
  private readonly toolService = inject(ToolService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);

  // Modal State
  showToolRequestForm = signal(false);
  showUploadModal = signal(false);

  // Data State
  business = signal<Business | null>(null);
  isLoading = signal(true);
  tools = this.toolService.tools;
  toolsLoading = this.toolService.isLoading;

  // Document stats
  documentCount = signal<number | null>(null);
  documentsProcessing = signal(false);
  private processingPollTimer: ReturnType<typeof setInterval> | null = null;

  // Computed
  hasBusiness = computed(() => !!this.business());
  businessStatus = computed(() => this.business()?.status || 'active');
  availableToolsCount = computed(() => this.tools().filter(t => t.available).length);

  businessCategory = computed(() => {
    const biz = this.business();
    if (!biz) return '';
    if (biz.subdomain) return getSubdomainName(biz.domain, biz.subdomain);
    if (biz.domain) return getDomainName(biz.domain);
    return biz.category || '';
  });

  firstName = computed(() => {
    const name = this.authService.currentUser()?.name || 'User';
    return name.split(' ')[0];
  });

  businessInitials = computed(() => {
    const name = this.business()?.business_name || '';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'BZ';
  });

  benefits = [
    { icon: '⚡', title: 'Instant Access', description: 'Start using AI tools immediately after registration.', bgColor: 'bg-yellow-100' },
    { icon: '🎯', title: 'Domain-Specific Tools', description: 'Tools tailored for your profession and practice area.', bgColor: 'bg-blue-100' },
    { icon: '📈', title: 'Grow Your Practice', description: 'Save time on research and focus on what matters.', bgColor: 'bg-green-100' }
  ];

  // Helper functions exposed to template
  getTierBadgeClass = getTierBadgeClass;

  ngOnInit(): void {
    this.loadDashboardData();
  }

  private loadDashboardData(): void {
    this.isLoading.set(true);

    const user = this.authService.currentUser();
    if (!user?.business_id) {
      this.business.set(null);
      this.isLoading.set(false);
      return;
    }

    this.businessService.getMyBusiness().subscribe({
      next: (business) => {
        if (business) {
          this.business.set(business);
          if (business.business_id) {
            this.authService.updateUserBusiness(business.business_id);
          }
          this.loadTools();
          this.loadDocumentCount();
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.business.set(null);
        this.isLoading.set(false);
      }
    });
  }

  private loadTools(): void {
    this.toolService.getToolCatalog().subscribe({
      error: (err) => console.error('Failed to load tools:', err)
    });
  }

  getToolIcon(tool: Tool): string {
    if (tool.icon) {
      const iconMap: Record<string, string> = {
        'building': '🏢', 'help-circle': '❓', 'file-text': '📄',
        'tag': '🏷️', 'utensils': '🍽️', 'wifi': '📶',
        'stethoscope': '🩺', 'shopping-bag': '🛍️', 'chart': '📊',
        'tool': '🔧', 'search': '🔍', 'scale': '⚖️',
        'calculator': '🧮', 'document': '📑', 'gavel': '⚖️'
      };
      return iconMap[tool.icon] || getToolCategoryIcon(tool.category as any);
    }
    return getToolCategoryIcon(tool.category as any);
  }

  /**
   * Navigate to Ask AI with pre-selected tool
   */
  tryTool(tool: Tool): void {
    // Store selected tool in sessionStorage for chat to pick up
    sessionStorage.setItem('om_selected_tool', JSON.stringify({
      tool_id: tool.tool_id,
      name: tool.name,
      slug: tool.slug
    }));
    this.router.navigate(['/my/chat']);
  }

  onToolRequestSubmitted(): void {
    this.showToolRequestForm.set(false);
  }

  onDocumentsUploaded(docs: { documentId: string; filename: string }[]): void {
    this.showUploadModal.set(false);

    // Show processing indicator and refresh count
    this.documentsProcessing.set(true);
    this.loadDocumentCount();

    this.toastService.info({
      title: 'Processing documents',
      message: `${docs.length} document${docs.length > 1 ? 's' : ''} being prepared for AI search.`,
      duration: 5000
    });

    // Poll for processing completion — check every 10s for up to 2 minutes
    let pollCount = 0;
    this.clearProcessingPoll();
    this.processingPollTimer = setInterval(() => {
      pollCount++;
      this.businessService.getDocuments(1, 50).subscribe({
        next: (result) => {
          // Update count
          this.documentCount.set(result.total);

          // Check if any docs are still processing
          const stillProcessing = result.documents.some(
            d => d.status === 'uploaded' || d.status === 'processing'
          );

          if (!stillProcessing || pollCount >= 12) {
            this.documentsProcessing.set(false);
            this.clearProcessingPoll();

            if (!stillProcessing && pollCount < 12) {
              this.toastService.success({
                title: 'Documents ready',
                message: 'Your documents are now available for AI search.'
              });
            }
          }
        },
        error: () => {
          // Stop polling on error
          this.documentsProcessing.set(false);
          this.clearProcessingPoll();
        }
      });
    }, 10000);
  }

  private loadDocumentCount(): void {
    this.businessService.getStorageUsage().subscribe({
      next: (usage) => this.documentCount.set(usage.documents_count),
      error: () => {} // Silently fail — stat card will show --
    });
  }

  private clearProcessingPoll(): void {
    if (this.processingPollTimer) {
      clearInterval(this.processingPollTimer);
      this.processingPollTimer = null;
    }
  }

  ngOnDestroy(): void {
    this.clearProcessingPoll();
  }
}
