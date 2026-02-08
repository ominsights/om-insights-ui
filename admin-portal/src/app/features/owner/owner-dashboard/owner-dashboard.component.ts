/**
 * Owner Dashboard Component
 * Main dashboard for business owners
 */

import { Component, inject, computed, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { BusinessService } from '../../../core/services/business.service';
import { QueryInterfaceComponent } from '../../../shared/components/query-interface/query-interface.component';
import { ToolCatalogComponent } from '../../../shared/components/tool-catalog/tool-catalog.component';
import { ToolRequestFormComponent } from '../../../shared/components/tool-request-form/tool-request-form.component';
import { DocumentUploadModalComponent } from '../../../shared/components/document-upload-modal/document-upload-modal.component';
import { Business, getDomainName, getSubdomainName } from '../../../core/models/business.model';

@Component({
  selector: 'app-owner-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    QueryInterfaceComponent,
    ToolCatalogComponent,
    ToolRequestFormComponent,
    DocumentUploadModalComponent
  ],
  templateUrl: './owner-dashboard.component.html',
  styleUrl: './owner-dashboard.component.scss'
})
export class OwnerDashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly businessService = inject(BusinessService);

  // Modal State
  showToolRequestForm = signal(false);
  showUploadModal = signal(false);

  // Data State
  business = signal<Business | null>(null);
  isLoading = signal(true);

  // Computed
  hasBusiness = computed(() => !!this.business());
  businessStatus = computed(() => this.business()?.status || 'active');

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
    { icon: '⚡', title: 'Instant Access', description: 'Start using AI tools immediately after registration. No waiting.', bgColor: 'bg-yellow-100', delay: '0.1s' },
    { icon: '🎯', title: 'Domain-Specific Tools', description: 'Tools tailored for your profession and practice area.', bgColor: 'bg-blue-100', delay: '0.2s' },
    { icon: '📈', title: 'Grow Your Practice', description: 'Save time on research and focus on what matters.', bgColor: 'bg-green-100', delay: '0.3s' }
  ];

  ngOnInit(): void {
    this.loadDashboardData();
  }

  private loadDashboardData(): void {
    this.isLoading.set(true);

    this.businessService.getMyBusiness().subscribe({
      next: (business) => {
        if (business) {
          this.business.set(business);
          if (business.business_id) {
            this.authService.updateUserBusiness(business.business_id);
          }
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.business.set(null);
        this.isLoading.set(false);
      }
    });
  }

  onToolRequestSubmitted(): void {
    // Tool request submitted - refresh data if needed
  }

  onDocumentsUploaded(docs: { documentId: string; filename: string }[]): void {
    // Documents uploaded successfully
    this.showUploadModal.set(false);
  }

  onToolSelected(tool: any): void {
    // Tool selected - handle tool activation
  }
}
