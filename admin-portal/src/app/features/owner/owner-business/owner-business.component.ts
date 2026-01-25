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
import { BusinessService } from '../../../core/services/business.service';
import { ToastService } from '../../../core/services/toast.service';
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
  imports: [CommonModule, RouterLink, FormsModule],
  template: `
    <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      @if (isLoading()) {
        <div class="flex items-center justify-center py-16">
          <div class="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      } @else if (!hasBusiness()) {
        <!-- No Business -->
        <div class="text-center py-16">
          <div class="w-24 h-24 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-6">
            <svg class="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
            </svg>
          </div>
          <h2 class="text-2xl font-bold text-gray-900 mb-2">No Business Registered</h2>
          <p class="text-gray-600 mb-8">Register your business to get started</p>
          <a routerLink="/my/business/register" class="btn-primary btn-lg">Register Your Business</a>
        </div>
      } @else {
        <!-- Header -->
        <div class="mb-8">
          <a routerLink="/my/dashboard" class="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"/>
            </svg>
            Back to Dashboard
          </a>
          <h1 class="text-3xl font-bold text-gray-900">My Business</h1>
          <p class="text-gray-600 mt-1">Manage your business profile and settings</p>
        </div>
        
        <!-- Business Card Header -->
        <div class="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-6 mb-6 text-white">
          <div class="flex items-center gap-4">
            <div class="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center text-2xl font-bold">
              {{ businessInitials() }}
            </div>
            <div class="flex-1">
              <h2 class="text-2xl font-bold">{{ business()?.business_name }}</h2>
              <p class="text-white/80">{{ businessCategory() }}</p>
            </div>
            <span class="px-4 py-2 rounded-full bg-white/20 backdrop-blur text-sm font-medium">
              {{ statusLabel() }}
            </span>
          </div>
        </div>

        <div class="grid lg:grid-cols-3 gap-6">
          <!-- Left Column: Business Info -->
          <div class="lg:col-span-2 space-y-6">
            
            <!-- Business Information -->
            <div class="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <h3 class="font-semibold text-gray-900">Business Information</h3>
                @if (!isEditing()) {
                  <button (click)="startEditing()" class="text-blue-600 hover:text-blue-700 text-sm font-medium">
                    Edit
                  </button>
                }
              </div>
              
              <div class="p-6">
                @if (isEditing()) {
                  <!-- Edit Mode -->
                  <div class="space-y-4">
                    <div>
                      <label class="label">Business Name</label>
                      <input type="text" [(ngModel)]="editForm.business_name" class="input">
                    </div>
                    <div class="grid grid-cols-2 gap-4">
                      <div>
                        <label class="label">City</label>
                        <input type="text" [(ngModel)]="editForm.city" class="input">
                      </div>
                      <div>
                        <label class="label">Area</label>
                        <input type="text" [(ngModel)]="editForm.area" class="input">
                      </div>
                    </div>
                    <div>
                      <label class="label">Address</label>
                      <input type="text" [(ngModel)]="editForm.address" class="input" placeholder="Full street address">
                    </div>
                    <div class="grid grid-cols-2 gap-4">
                      <div>
                        <label class="label">Phone</label>
                        <input type="tel" [(ngModel)]="editForm.phone" class="input">
                      </div>
                      <div>
                        <label class="label">Email</label>
                        <input type="email" [(ngModel)]="editForm.email" class="input">
                      </div>
                    </div>
                    <div>
                      <label class="label">Website (Optional)</label>
                      <input type="url" [(ngModel)]="editForm.website" class="input" placeholder="https://yourfirm.com">
                    </div>
                    <div class="flex items-center gap-3 pt-4">
                      <button (click)="saveChanges()" class="btn-primary btn-sm" [disabled]="isSaving()">
                        @if (isSaving()) {
                          <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                          </svg>
                        }
                        Save Changes
                      </button>
                      <button (click)="cancelEditing()" class="btn-secondary btn-sm">Cancel</button>
                    </div>
                  </div>
                } @else {
                  <!-- View Mode -->
                  <div class="space-y-4">
                    <div class="flex items-start gap-3">
                      <svg class="w-5 h-5 text-gray-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                      </svg>
                      <div>
                        <p class="text-gray-900">{{ business()?.location?.address || business()?.location?.area }}</p>
                        <p class="text-gray-500 text-sm">{{ business()?.location?.city }}</p>
                      </div>
                    </div>
                    
                    <div class="flex items-center gap-3">
                      <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/>
                      </svg>
                      <span class="text-gray-900">{{ business()?.contact?.phone || business()?.contact?.whatsapp }}</span>
                    </div>
                    
                    @if (business()?.contact?.email) {
                      <div class="flex items-center gap-3">
                        <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                        </svg>
                        <span class="text-gray-900">{{ business()?.contact?.email }}</span>
                      </div>
                    }
                    
                    @if (business()?.contact?.website) {
                      <div class="flex items-center gap-3">
                        <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"/>
                        </svg>
                        <a [href]="business()?.contact?.website" target="_blank" class="text-blue-600 hover:underline">
                          {{ business()?.contact?.website }}
                        </a>
                      </div>
                    }
                    
                    <div class="flex items-center gap-3 pt-2 border-t border-gray-100">
                      <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
                      </svg>
                      <div>
                        <span class="text-gray-900">{{ business()?.owner_name }}</span>
                        <span class="text-gray-500 text-sm ml-2">Owner</span>
                      </div>
                    </div>
                  </div>
                }
              </div>
            </div>

            <!-- Documents Section -->
            <div class="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 class="font-semibold text-gray-900">Your Documents</h3>
                  <p class="text-sm text-gray-500">Upload documents to enhance AI responses</p>
                </div>
                <button class="btn-primary btn-sm">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
                  </svg>
                  Upload
                </button>
              </div>
              
              <div class="p-6">
                @if (documents().length === 0) {
                  <div class="text-center py-8">
                    <div class="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
                      <svg class="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                      </svg>
                    </div>
                    <h4 class="font-medium text-gray-900 mb-1">No documents yet</h4>
                    <p class="text-sm text-gray-500 mb-4">Upload case files, contracts, or reference documents</p>
                    <p class="text-xs text-gray-400">Supported: PDF, DOC, DOCX (max 10MB each)</p>
                  </div>
                } @else {
                  <div class="space-y-3">
                    @for (doc of documents(); track doc.id) {
                      <div class="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                        <div class="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                          <svg class="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                          </svg>
                        </div>
                        <div class="flex-1 min-w-0">
                          <p class="font-medium text-gray-900 truncate">{{ doc.name }}</p>
                          <p class="text-xs text-gray-500">{{ doc.size }} • {{ doc.uploadedAt }}</p>
                        </div>
                        <button class="text-gray-400 hover:text-red-500">
                          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                          </svg>
                        </button>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
          </div>

          <!-- Right Column: Plan & Stats -->
          <div class="space-y-6">
            
            <!-- Current Plan -->
            <div class="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div class="px-6 py-4 border-b border-gray-100">
                <h3 class="font-semibold text-gray-900">Your Plan</h3>
              </div>
              <div class="p-6">
                <div class="flex items-center gap-3 mb-4">
                  <div class="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center">
                    <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"/>
                    </svg>
                  </div>
                  <div>
                    <p class="font-bold text-gray-900 text-lg capitalize">{{ business()?.plan || 'Starter' }}</p>
                    <p class="text-sm text-gray-500">Current plan</p>
                  </div>
                </div>
                
                <div class="space-y-2 mb-4">
                  <div class="flex items-center gap-2 text-sm">
                    <svg class="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                    </svg>
                    <span class="text-gray-600">Unlimited queries</span>
                  </div>
                  <div class="flex items-center gap-2 text-sm">
                    <svg class="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                    </svg>
                    <span class="text-gray-600">All {{ getDomainName(business()?.domain || '') }} tools</span>
                  </div>
                  <div class="flex items-center gap-2 text-sm">
                    <svg class="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                    </svg>
                    <span class="text-gray-600">10GB document storage</span>
                  </div>
                </div>
                
                <button class="w-full btn-secondary btn-sm">
                  Upgrade Plan
                </button>
              </div>
            </div>

            <!-- Usage Stats -->
            <div class="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div class="px-6 py-4 border-b border-gray-100">
                <h3 class="font-semibold text-gray-900">This Month</h3>
              </div>
              <div class="p-6 space-y-4">
                <div>
                  <div class="flex items-center justify-between mb-1">
                    <span class="text-sm text-gray-600">Queries</span>
                    <span class="text-sm font-medium text-gray-900">{{ usageStats().queries }}</span>
                  </div>
                  <div class="w-full bg-gray-200 rounded-full h-2">
                    <div class="bg-blue-600 h-2 rounded-full" [style.width.%]="usageStats().queriesPercent"></div>
                  </div>
                </div>
                
                <div>
                  <div class="flex items-center justify-between mb-1">
                    <span class="text-sm text-gray-600">Documents</span>
                    <span class="text-sm font-medium text-gray-900">{{ usageStats().documents }} / 50</span>
                  </div>
                  <div class="w-full bg-gray-200 rounded-full h-2">
                    <div class="bg-purple-600 h-2 rounded-full" [style.width.%]="usageStats().documentsPercent"></div>
                  </div>
                </div>
                
                <div>
                  <div class="flex items-center justify-between mb-1">
                    <span class="text-sm text-gray-600">Storage</span>
                    <span class="text-sm font-medium text-gray-900">{{ usageStats().storage }}</span>
                  </div>
                  <div class="w-full bg-gray-200 rounded-full h-2">
                    <div class="bg-green-600 h-2 rounded-full" [style.width.%]="usageStats().storagePercent"></div>
                  </div>
                </div>
                
                <a routerLink="/my/analytics" class="block text-center text-sm text-blue-600 hover:text-blue-700 font-medium pt-2">
                  View detailed analytics →
                </a>
              </div>
            </div>

            <!-- Account Info -->
            <div class="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div class="px-6 py-4 border-b border-gray-100">
                <h3 class="font-semibold text-gray-900">Account</h3>
              </div>
              <div class="p-6 space-y-3 text-sm">
                <div class="flex items-center justify-between">
                  <span class="text-gray-600">Member since</span>
                  <span class="text-gray-900">{{ formatDate(business()?.created_at) }}</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-gray-600">Business ID</span>
                  <span class="text-gray-900 font-mono text-xs">{{ business()?.business_id }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class OwnerBusinessComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly toast = inject(ToastService);
  
  business = signal<Business | null>(null);
  isLoading = signal(true);
  isEditing = signal(false);
  isSaving = signal(false);
  documents = signal<Array<{id: string; name: string; size: string; uploadedAt: string}>>([]);
  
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
  }
  
  private loadBusiness(): void {
    this.isLoading.set(true);
    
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
  
  startEditing(): void {
    const biz = this.business();
    if (!biz) return;
    
    this.editForm = {
      business_name: biz.business_name || '',
      city: biz.location?.city || '',
      area: biz.location?.area || '',
      address: biz.location?.address || '',
      phone: biz.contact?.phone || biz.contact?.whatsapp || '',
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
}
