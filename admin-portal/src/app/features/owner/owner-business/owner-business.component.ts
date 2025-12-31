/**
 * Owner Business Component
 * View and edit business details - uses actual business data from API
 */

import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BusinessService } from '../../../core/services/business.service';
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
  imports: [CommonModule, RouterLink],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      @if (isLoading()) {
        <!-- Loading State -->
        <div class="flex items-center justify-center py-16">
          <div class="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      } @else if (!hasBusiness()) {
        <!-- No Business - Redirect to Register -->
        <div class="text-center py-16">
          <div class="w-24 h-24 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-6">
            <svg class="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
            </svg>
          </div>
          <h2 class="text-2xl font-bold text-gray-900 mb-2">No Business Registered</h2>
          <p class="text-gray-600 mb-8">Register your business to get started with your AI assistant</p>
          <a routerLink="/my/business/register" class="btn-primary btn-lg">
            Register Your Business
          </a>
        </div>
      } @else {
        <!-- Business Details -->
        <div class="mb-8 flex items-center justify-between">
          <div>
            <h1 class="text-3xl font-bold text-gray-900">My Business</h1>
            <p class="text-gray-600 mt-1">Manage your business information</p>
          </div>
          <button class="btn-primary btn-md">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
            </svg>
            Edit Business
          </button>
        </div>
        
        <!-- Business Card -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-8">
          <div class="p-6 bg-gradient-to-r from-blue-600 to-purple-600">
            <div class="flex items-center gap-4">
              <div class="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center text-white text-3xl font-bold">
                {{ businessInitials() }}
              </div>
              <div class="text-white">
                <h2 class="text-2xl font-bold">{{ business()?.business_name }}</h2>
                <p class="text-white/80">{{ businessCategory() }}</p>
                <div class="flex items-center gap-2 mt-2">
                  <span 
                    class="px-3 py-1 rounded-full text-sm font-medium"
                    [class]="statusBadgeClass()"
                  >
                    {{ statusConfig().label }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div class="p-6 grid md:grid-cols-2 gap-6">
            <div>
              <h3 class="font-semibold text-gray-900 mb-4">Business Information</h3>
              <div class="space-y-3">
                <div class="flex items-start gap-3">
                  <svg class="w-5 h-5 text-gray-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                  </svg>
                  <div>
                    <p class="text-gray-900">{{ business()?.location?.address || business()?.location?.area || 'No address' }}</p>
                    <p class="text-gray-500 text-sm">{{ business()?.location?.city }}{{ business()?.location?.state ? ', ' + business()?.location?.state : '' }}</p>
                  </div>
                </div>
                
                @if (business()?.domain) {
                  <div class="flex items-start gap-3">
                    <svg class="w-5 h-5 text-gray-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
                    </svg>
                    <div>
                      <p class="text-gray-900">{{ getDomainName(business()!.domain) }}</p>
                      <p class="text-gray-500 text-sm">Business Domain</p>
                    </div>
                  </div>
                }
              </div>
            </div>
            
            <div>
              <h3 class="font-semibold text-gray-900 mb-4">Contact</h3>
              <div class="space-y-3">
                @if (business()?.contact?.whatsapp) {
                  <div class="flex items-center gap-3">
                    <svg class="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    <span class="text-gray-900">{{ business()?.contact?.whatsapp }}</span>
                    @if (business()?.whatsapp_verified) {
                      <span class="text-xs text-green-600 font-medium">✓ Verified</span>
                    }
                  </div>
                }
                
                @if (business()?.contact?.phone && business()?.contact?.phone !== business()?.contact?.whatsapp) {
                  <div class="flex items-center gap-3">
                    <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/>
                    </svg>
                    <span class="text-gray-900">{{ business()?.contact?.phone }}</span>
                  </div>
                }
                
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
                
                @if (business()?.owner_name) {
                  <div class="flex items-center gap-3 pt-2 border-t border-gray-100">
                    <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
                    </svg>
                    <div>
                      <span class="text-gray-900">{{ business()?.owner_name }}</span>
                      <span class="text-gray-500 text-sm ml-2">Owner</span>
                    </div>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>
        
        <!-- Additional Info -->
        <div class="grid md:grid-cols-2 gap-6 mb-8">
          <!-- Status & Plan -->
          <div class="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 class="font-semibold text-gray-900 mb-4">Account Status</h3>
            <div class="space-y-3">
              <div class="flex items-center justify-between">
                <span class="text-gray-600">Status</span>
                <span [class]="'badge-' + statusConfig().color">{{ statusConfig().label }}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-gray-600">Plan</span>
                <span class="font-medium text-gray-900 capitalize">{{ business()?.plan || 'Free' }}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-gray-600">Created</span>
                <span class="text-gray-900">{{ formatDate(business()?.created_at) }}</span>
              </div>
              @if (business()?.activated_at) {
                <div class="flex items-center justify-between">
                  <span class="text-gray-600">Activated</span>
                  <span class="text-gray-900">{{ formatDate(business()?.activated_at) }}</span>
                </div>
              }
            </div>
          </div>
          
          <!-- Data Sources -->
          <div class="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 class="font-semibold text-gray-900 mb-4">Data Sources</h3>
            <div class="space-y-3">
              <div class="flex items-center justify-between">
                <span class="text-gray-600">Website Crawled</span>
                <span [class]="business()?.data_sources?.website_crawled ? 'text-green-600' : 'text-gray-400'">
                  {{ business()?.data_sources?.website_crawled ? '✓ Yes' : '✗ No' }}
                </span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-gray-600">Google Maps Synced</span>
                <span [class]="business()?.data_sources?.google_maps_synced ? 'text-green-600' : 'text-gray-400'">
                  {{ business()?.data_sources?.google_maps_synced ? '✓ Yes' : '✗ No' }}
                </span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-gray-600">Manual Entry</span>
                <span [class]="business()?.data_sources?.manual_entry ? 'text-green-600' : 'text-gray-400'">
                  {{ business()?.data_sources?.manual_entry ? '✓ Yes' : '✗ No' }}
                </span>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Tools Config -->
        @if (business()?.tool_config) {
          <div class="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h3 class="font-semibold text-gray-900 mb-4">Tool Configuration</h3>
            <div class="grid md:grid-cols-2 gap-4">
              <div>
                <p class="text-sm text-gray-500 mb-2">Custom Tools</p>
                @if (business()?.tool_config?.custom_tools?.length) {
                  <div class="flex flex-wrap gap-2">
                    @for (tool of business()?.tool_config?.custom_tools; track tool) {
                      <span class="px-2 py-1 bg-blue-100 text-blue-700 rounded text-sm">{{ tool }}</span>
                    }
                  </div>
                } @else {
                  <p class="text-gray-400 text-sm">None configured</p>
                }
              </div>
              <div>
                <p class="text-sm text-gray-500 mb-2">Disabled Tools</p>
                @if (business()?.tool_config?.disabled_tools?.length) {
                  <div class="flex flex-wrap gap-2">
                    @for (tool of business()?.tool_config?.disabled_tools; track tool) {
                      <span class="px-2 py-1 bg-red-100 text-red-700 rounded text-sm">{{ tool }}</span>
                    }
                  </div>
                } @else {
                  <p class="text-gray-400 text-sm">None disabled</p>
                }
              </div>
            </div>
          </div>
        }
      }
    </div>
  `
})

export class OwnerBusinessComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  
  business = signal<Business | null>(null);
  isLoading = signal(true);
  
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
  
  statusConfig = computed(() => {
    const status = this.business()?.status || BusinessStatus.DRAFT;
    return STATUS_CONFIGS[status] || STATUS_CONFIGS[BusinessStatus.DRAFT];
  });
  
  getDomainName = getDomainName;
  
  statusBadgeClass(): string {
    const status = this.business()?.status;
    switch (status) {
      case 'live': return 'bg-green-500/20 text-green-100';
      case 'verified': return 'bg-blue-500/20 text-blue-100';
      case 'pending_review': return 'bg-yellow-500/20 text-yellow-100';
      case 'enriching': return 'bg-blue-500/20 text-blue-100';
      case 'suspended': return 'bg-red-500/20 text-red-100';
      default: return 'bg-gray-500/20 text-gray-100';
    }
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
  }
  
  private loadBusiness(): void {
    this.isLoading.set(true);
    
    this.businessService.getMyBusiness().subscribe({
      next: (business) => {
        console.log('Loaded business:', business);
        this.business.set(business);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load business:', err);
        this.business.set(null);
        this.isLoading.set(false);
      }
    });
  }
}
