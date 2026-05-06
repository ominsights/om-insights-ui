/**
 * Business Review Component
 * Allows business owners to review and edit AI-enriched profile before going live
 */

import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { BusinessService } from '@core/services/business.service';
import { EnrichmentService } from '@core/services/enrichment.service';
import { DomainCatalogService } from '@core/services/domain-catalog.service';
import { ToastService } from '@core/services/toast.service';
import { ToolService } from '@core/services/tool.service';
import { AuthService } from '@core/services/auth.service';
import { ToolRequestFormComponent } from '@shared/components/modals/tool-request-form/tool-request-form.component';
import { 
  Business, 
  EnrichmentData, 
  AIGeneratedData,
  ServiceItem,
  MenuItem,
  FAQ
} from '@core/models/business.model';

@Component({
  selector: 'app-business-review',
  standalone: true,
  imports: [RouterLink, FormsModule, ToolRequestFormComponent, DecimalPipe],
  templateUrl: './business-review.component.html',
  styleUrls: ['./business-review.component.scss']
})
export class BusinessReviewComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly enrichmentService = inject(EnrichmentService);
  private readonly domainCatalog = inject(DomainCatalogService);
  private readonly toastService = inject(ToastService);
  private readonly toolService = inject(ToolService);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  // State
  business = signal<Business | null>(null);
  enrichment = signal<EnrichmentData | null>(null);
  isLoading = signal(true);
  isSaving = signal(false);
  showToolRequestForm = signal(false);

  // Editable fields
  description = '';

  // Computed
  aiData = computed(() => this.enrichment()?.ai_data);
  
  services = computed(() => this.aiData()?.services || []);
  menuItems = computed(() => this.aiData()?.menu_items || []);
  faqs = computed(() => this.aiData()?.faqs || []);

  businessCategory = computed(() => {
    const biz = this.business();
    if (!biz) return '';
    if (biz.subdomain) return this.domainCatalog.subdomainName(biz.domain, biz.subdomain);
    if (biz.domain) return this.domainCatalog.domainName(biz.domain);
    return biz.category || '';
  });

  businessInitials = computed(() => {
    const name = this.business()?.business_name || '';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'BZ';
  });

  ngOnInit(): void {
    this.loadData();
  }

  private loadData(): void {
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
        
        if (business) {
          // Load enrichment data
          this.enrichmentService.getEnrichment().subscribe({
            next: (enrichment) => {
              this.enrichment.set(enrichment);
              this.description = enrichment.ai_data?.description || '';
              this.isLoading.set(false);
            },
            error: () => {
              this.isLoading.set(false);
            }
          });
        } else {
          this.isLoading.set(false);
        }
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  saveAndContinue(): void {
    this.isSaving.set(true);

    // Update enrichment with any edits
    const currentAiData = this.aiData();
    const updates: Partial<EnrichmentData> = {
      ai_data: {
        description: this.description,
        services: currentAiData?.services || [],
        menu_items: currentAiData?.menu_items || [],
        faqs: currentAiData?.faqs || [],
        photos: currentAiData?.photos || [],
        confidence_scores: currentAiData?.confidence_scores || {},
        hours: currentAiData?.hours,
        reviews_summary: currentAiData?.reviews_summary
      }
    };

    this.enrichmentService.updateEnrichment(updates).subscribe({
      next: () => {
        // Mark as verified and navigate to dashboard
        this.businessService.updateMyBusiness({ status: 'verified' as any }).subscribe({
          next: () => {
            this.isSaving.set(false);
            this.toastService.success('Profile saved! You can now go live.');
            this.router.navigate(['/my/dashboard']);
          },
          error: (err) => {
            console.error('Failed to update status:', err);
            this.isSaving.set(false);
            this.toastService.error('Failed to save. Please try again.');
          }
        });
      },
      error: (err) => {
        console.error('Failed to save enrichment:', err);
        this.isSaving.set(false);
        this.toastService.error('Failed to save. Please try again.');
      }
    });
  }

  onToolRequestSubmitted(): void {
    this.toastService.success('Tool request submitted! We\'ll review it soon.');
  }
}
