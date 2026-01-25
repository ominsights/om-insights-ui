/**
 * Owner Dashboard Component (Simplified)
 * 
 * FOCUSED UI:
 * - NO BUSINESS: Show "Register Your Business" CTA
 * - HAS BUSINESS: Show Query Interface + Tool Catalog
 * 
 * Stats/Analytics moved to dedicated Analytics page.
 */

import { Component, inject, computed, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { BusinessService } from '../../../core/services/business.service';
import { QueryInterfaceComponent } from '../../../shared/components/query-interface/query-interface.component';
import { ToolCatalogComponent } from '../../../shared/components/tool-catalog/tool-catalog.component';
import { ToolRequestFormComponent } from '../../../shared/components/tool-request-form/tool-request-form.component';
import { 
  Business, 
  getDomainName, 
  getSubdomainName 
} from '../../../core/models/business.model';

@Component({
  selector: 'app-owner-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, QueryInterfaceComponent, ToolCatalogComponent, ToolRequestFormComponent],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <!-- Welcome Section -->
      <div class="mb-8 animate-slide-up">
        <h1 class="text-3xl font-bold text-gray-900">
          Welcome back, {{ firstName() }}! 👋
        </h1>
        <p class="text-gray-600 mt-1">What would you like to do today?</p>
      </div>
      
      <!-- Loading State -->
      @if (isLoading()) {
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
          <div class="w-12 h-12 mx-auto mb-4 rounded-full bg-blue-100 flex items-center justify-center">
            <svg class="w-6 h-6 text-blue-600 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
            </svg>
          </div>
          <p class="text-gray-600">Loading your dashboard...</p>
        </div>
      }
      
      <!-- STATE: No Business Registered -->
      @else if (!hasBusiness()) {
        <div class="bg-gradient-to-br from-blue-600 to-purple-600 rounded-3xl p-8 md:p-12 text-white mb-8 animate-slide-up relative overflow-hidden">
          <div class="absolute inset-0 opacity-10">
            <div class="absolute top-0 right-0 w-64 h-64 rounded-full border-2 border-white transform translate-x-1/2 -translate-y-1/2"></div>
            <div class="absolute bottom-0 left-0 w-96 h-96 rounded-full border-2 border-white transform -translate-x-1/2 translate-y-1/2"></div>
          </div>
          
          <div class="relative z-10 flex flex-col md:flex-row items-center gap-8">
            <div class="flex-1">
              <div class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/20 backdrop-blur-sm mb-6">
                <span class="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
                <span class="text-sm font-medium">Get started in 3 minutes</span>
              </div>
              
              <h2 class="text-3xl md:text-4xl font-bold mb-4">
                Register Your Business & Start Using AI Tools Today!
              </h2>
              <p class="text-lg text-white/80 mb-8 max-w-xl">
                Set up your AI-powered assistant. Get immediate access to professional tools tailored for your practice.
              </p>
              
              <a routerLink="/my/business/register" class="inline-flex items-center gap-2 px-8 py-4 bg-white text-blue-600 rounded-xl font-bold text-lg hover:bg-gray-100 transition-all hover:scale-105 shadow-xl">
                Register Your Business
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
                </svg>
              </a>
            </div>
            
            <div class="hidden md:block">
              <div class="w-48 h-48 rounded-full bg-white/10 flex items-center justify-center">
                <span class="text-8xl">⚖️</span>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Benefits Cards -->
        <div class="grid md:grid-cols-3 gap-6 mb-8">
          @for (benefit of benefits; track benefit.title) {
            <div class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-lg transition-all animate-slide-up" [style.animation-delay]="benefit.delay">
              <div class="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" [class]="benefit.bgColor">
                <span class="text-3xl">{{ benefit.icon }}</span>
              </div>
              <h3 class="text-lg font-bold text-gray-900 mb-2">{{ benefit.title }}</h3>
              <p class="text-gray-600">{{ benefit.description }}</p>
            </div>
          }
        </div>
      }
      
      <!-- HAS BUSINESS - Show Dashboard with Tools -->
      @else {
        <!-- Business Header Card -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6 animate-slide-up">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="flex items-center gap-4">
              <div class="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center text-white text-2xl font-bold">
                {{ businessInitials() }}
              </div>
              <div>
                <h2 class="text-xl font-bold text-gray-900">{{ business()?.business_name }}</h2>
                <div class="flex items-center gap-2 mt-1">
                  <span class="badge-success">
                    <span class="w-2 h-2 rounded-full bg-green-500"></span>
                    Active
                  </span>
                  <span class="text-gray-500">•</span>
                  <span class="text-gray-600">{{ businessCategory() }}</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-3">
              <a routerLink="/my/analytics" class="btn-secondary btn-sm">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
                </svg>
                Analytics
              </a>
              <a routerLink="/my/business" class="btn-secondary btn-sm">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                </svg>
                Settings
              </a>
            </div>
          </div>
        </div>

        <!-- Query Interface - Primary Feature -->
        <div class="mb-8">
          <app-query-interface [businessId]="business()?.business_id || ''"></app-query-interface>
        </div>
        
        <!-- Tool Catalog -->
        <div class="grid lg:grid-cols-3 gap-6">
          <div class="lg:col-span-2">
            <app-tool-catalog 
              (requestTool)="showToolRequestForm.set(true)"
              (toolSelected)="onToolSelected($event)"
            ></app-tool-catalog>
          </div>
          
          <!-- Quick Actions Sidebar -->
          <div class="space-y-6">
            <!-- Request Tool Card -->
            <div class="bg-gradient-to-br from-purple-50 to-blue-50 rounded-2xl p-6 border border-purple-100">
              <h3 class="font-bold text-gray-900 mb-2">Need a custom tool?</h3>
              <p class="text-sm text-gray-600 mb-4">Tell us what you need and we'll build it for you.</p>
              <button 
                (click)="showToolRequestForm.set(true)" 
                class="w-full btn-primary btn-sm"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
                </svg>
                Request a Tool
              </button>
            </div>
            
            <!-- Help Card -->
            <div class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <h3 class="font-bold text-gray-900 mb-3">Getting Started</h3>
              <ul class="space-y-3 text-sm">
                <li class="flex items-start gap-2">
                  <span class="text-green-500 mt-0.5">✓</span>
                  <span class="text-gray-600">Use the Query Interface to ask questions</span>
                </li>
                <li class="flex items-start gap-2">
                  <span class="text-green-500 mt-0.5">✓</span>
                  <span class="text-gray-600">Browse tools tailored for your practice</span>
                </li>
                <li class="flex items-start gap-2">
                  <span class="text-green-500 mt-0.5">✓</span>
                  <span class="text-gray-600">Upload documents to enhance AI responses</span>
                </li>
                <li class="flex items-start gap-2">
                  <span class="text-blue-500 mt-0.5">→</span>
                  <a routerLink="/my/documents" class="text-blue-600 hover:underline">Upload Documents</a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Suspended Notice (only if suspended) -->
        @if (businessStatus() === 'suspended') {
          <div class="bg-red-50 border border-red-200 rounded-2xl p-6 mt-6 text-center">
            <div class="w-12 h-12 mx-auto mb-3 rounded-full bg-red-100 flex items-center justify-center">
              <svg class="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
              </svg>
            </div>
            <h3 class="font-bold text-gray-900 mb-1">Business Suspended</h3>
            <p class="text-sm text-gray-600">Your business has been temporarily suspended. Please contact support.</p>
          </div>
        }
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
export class OwnerDashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly businessService = inject(BusinessService);
  
  // Tool Request Modal State
  showToolRequestForm = signal(false);
  
  // State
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
    { icon: '🎯', title: 'Domain-Specific Tools', description: 'Tools tailored for Legal and CA professionals.', bgColor: 'bg-blue-100', delay: '0.2s' },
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
    console.log('Tool request submitted');
  }
  
  onToolSelected(tool: any): void {
    console.log('Tool selected:', tool);
  }
}
