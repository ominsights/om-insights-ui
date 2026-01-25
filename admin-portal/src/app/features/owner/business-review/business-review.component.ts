/**
 * Business Review Component
 * Allows business owners to review and edit AI-enriched profile before going live
 */

import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { BusinessService } from '../../../core/services/business.service';
import { EnrichmentService } from '../../../core/services/enrichment.service';
import { ToastService } from '../../../core/services/toast.service';
import { ToolService } from '../../../core/services/tool.service';
import { ToolRequestFormComponent } from '../../../shared/components/tool-request-form/tool-request-form.component';
import { 
  Business, 
  EnrichmentData, 
  AIGeneratedData,
  ServiceItem,
  MenuItem,
  FAQ,
  getDomainName,
  getSubdomainName
} from '../../../core/models/business.model';

@Component({
  selector: 'app-business-review',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, ToolRequestFormComponent],
  template: `
    <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <!-- Header -->
      <div class="mb-8">
        <a routerLink="/my/dashboard" class="inline-flex items-center text-gray-600 hover:text-gray-900 mb-4">
          <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
          </svg>
          Back to Dashboard
        </a>
        <h1 class="text-3xl font-bold text-gray-900">Review Your Business Profile</h1>
        <p class="text-gray-600 mt-2">We've gathered this information from your website and Google Business. Please review and make any corrections.</p>
      </div>

      @if (isLoading()) {
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
          <div class="w-12 h-12 mx-auto mb-4 rounded-full bg-blue-100 flex items-center justify-center">
            <svg class="w-6 h-6 text-blue-600 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
            </svg>
          </div>
          <p class="text-gray-600">Loading your profile...</p>
        </div>
      } @else if (business()) {
        <!-- Business Info Card -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
          <div class="flex items-center gap-4 mb-6">
            <div class="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center text-white text-2xl font-bold">
              {{ businessInitials() }}
            </div>
            <div>
              <h2 class="text-xl font-bold text-gray-900">{{ business()?.business_name }}</h2>
              <p class="text-gray-600">{{ businessCategory() }}</p>
            </div>
          </div>

          <!-- Description -->
          <div class="mb-6">
            <label class="block text-sm font-medium text-gray-700 mb-2">Business Description</label>
            <textarea 
              [(ngModel)]="description"
              rows="4"
              class="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Describe your business..."
            ></textarea>
            @if (aiData()?.confidence_scores?.['description']) {
              <p class="text-xs text-gray-500 mt-1">
                AI Confidence: {{ (aiData()?.confidence_scores?.['description'] || 0) * 100 | number:'1.0-0' }}%
              </p>
            }
          </div>

          <!-- Location -->
          <div class="grid md:grid-cols-2 gap-4 mb-6">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-2">City</label>
              <input 
                type="text" 
                [value]="business()?.location?.city || ''"
                disabled
                class="w-full px-4 py-3 border border-gray-200 rounded-xl bg-gray-50"
              />
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-2">Area</label>
              <input 
                type="text" 
                [value]="business()?.location?.area || ''"
                disabled
                class="w-full px-4 py-3 border border-gray-200 rounded-xl bg-gray-50"
              />
            </div>
          </div>

          <!-- Contact -->
          <div class="grid md:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-2">WhatsApp</label>
              <input 
                type="text" 
                [value]="business()?.contact?.whatsapp || ''"
                disabled
                class="w-full px-4 py-3 border border-gray-200 rounded-xl bg-gray-50"
              />
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-2">Website</label>
              <input 
                type="text" 
                [value]="business()?.contact?.website || business()?.data_sources?.website_url || ''"
                disabled
                class="w-full px-4 py-3 border border-gray-200 rounded-xl bg-gray-50"
              />
            </div>
          </div>
        </div>

        <!-- Services Section -->
        @if (services().length > 0) {
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
            <h3 class="text-lg font-bold text-gray-900 mb-4">Services</h3>
            <div class="space-y-3">
              @for (service of services(); track service.name; let i = $index) {
                <div class="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                  <div>
                    <p class="font-medium text-gray-900">{{ service.name }}</p>
                    @if (service.description) {
                      <p class="text-sm text-gray-600">{{ service.description }}</p>
                    }
                  </div>
                  @if (service.price) {
                    <span class="text-gray-700 font-medium">₹{{ service.price }}</span>
                  }
                </div>
              }
            </div>
          </div>
        }

        <!-- Menu Items Section -->
        @if (menuItems().length > 0) {
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
            <h3 class="text-lg font-bold text-gray-900 mb-4">Menu Items</h3>
            <div class="space-y-3">
              @for (item of menuItems(); track item.name; let i = $index) {
                <div class="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                  <div class="flex items-center gap-3">
                    @if (item.is_vegetarian) {
                      <span class="w-5 h-5 border-2 border-green-600 rounded flex items-center justify-center">
                        <span class="w-2 h-2 bg-green-600 rounded-full"></span>
                      </span>
                    } @else {
                      <span class="w-5 h-5 border-2 border-red-600 rounded flex items-center justify-center">
                        <span class="w-2 h-2 bg-red-600 rounded-full"></span>
                      </span>
                    }
                    <div>
                      <p class="font-medium text-gray-900">{{ item.name }}</p>
                      @if (item.description) {
                        <p class="text-sm text-gray-600">{{ item.description }}</p>
                      }
                    </div>
                  </div>
                  @if (item.price) {
                    <span class="text-gray-700 font-medium">₹{{ item.price }}</span>
                  }
                </div>
              }
            </div>
          </div>
        }

        <!-- FAQs Section -->
        @if (faqs().length > 0) {
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
            <h3 class="text-lg font-bold text-gray-900 mb-4">Frequently Asked Questions</h3>
            <div class="space-y-4">
              @for (faq of faqs(); track faq.question; let i = $index) {
                <div class="p-4 bg-gray-50 rounded-xl">
                  <p class="font-medium text-gray-900 mb-2">Q: {{ faq.question }}</p>
                  <p class="text-gray-600">A: {{ faq.answer }}</p>
                </div>
              }
            </div>
          </div>
        }

        <!-- Tool Request Section -->
        <div class="bg-gradient-to-br from-purple-50 to-blue-50 rounded-2xl border border-purple-200 p-6 mb-6">
          <div class="flex items-start gap-4">
            <div class="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center flex-shrink-0">
              <svg class="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/>
              </svg>
            </div>
            <div class="flex-1">
              <h3 class="text-lg font-bold text-gray-900 mb-2">What tools would help your business?</h3>
              <p class="text-gray-600 mb-4">
                Tell us what you need! We build custom AI tools based on your requests. 
                The more businesses request a tool, the faster we build it.
              </p>
              <button 
                (click)="showToolRequestForm.set(true)"
                class="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition-colors"
              >
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
                </svg>
                Request a Tool
              </button>
            </div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="flex flex-col sm:flex-row gap-4 mt-8">
          <button 
            (click)="saveAndContinue()"
            [disabled]="isSaving()"
            class="flex-1 px-6 py-4 gradient-primary text-white rounded-xl font-semibold hover:opacity-90 transition-all disabled:opacity-50"
          >
            @if (isSaving()) {
              <span class="flex items-center justify-center gap-2">
                <svg class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                </svg>
                Saving...
              </span>
            } @else {
              Looks Good - Continue
            }
          </button>
          <a routerLink="/my/dashboard" class="flex-1 px-6 py-4 border border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-all text-center">
            Save & Review Later
          </a>
        </div>

        <p class="text-center text-sm text-gray-500 mt-4">
          You can always edit this information later from your business settings.
        </p>
      } @else {
        <div class="bg-yellow-50 border border-yellow-200 rounded-2xl p-8 text-center">
          <p class="text-yellow-800">No business profile found. Please register your business first.</p>
          <a routerLink="/my/business/register" class="inline-block mt-4 px-6 py-3 gradient-primary text-white rounded-xl font-semibold">
            Register Business
          </a>
        </div>
      }
    </div>
    
    <!-- Tool Request Form Modal -->
    @if (showToolRequestForm()) {
      <app-tool-request-form
        (close)="showToolRequestForm.set(false)"
        (submitted)="onToolRequestSubmitted()"
      ></app-tool-request-form>
    }
  `,
  styles: [`:host { display: block; }`]
})
export class BusinessReviewComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly enrichmentService = inject(EnrichmentService);
  private readonly toastService = inject(ToastService);
  private readonly toolService = inject(ToolService);
  private readonly router = inject(Router);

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
    if (biz.subdomain) return getSubdomainName(biz.domain, biz.subdomain);
    if (biz.domain) return getDomainName(biz.domain);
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
