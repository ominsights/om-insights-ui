/**
 * Owner Dashboard Component
 * Main dashboard for business owners
 */

import { Component, inject, computed, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { BusinessService, BusinessAnalytics } from '../../../core/services/business.service';
import { Business, BusinessStatus, getDomainName, getSubdomainName } from '../../../core/models/business.model';

@Component({
  selector: 'app-owner-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <!-- Welcome Section -->
      <div class="mb-8 animate-slide-up">
        <h1 class="text-3xl font-bold text-gray-900">
          Welcome back, {{ firstName() }}! 👋
        </h1>
        <p class="text-gray-600 mt-1">Here's what's happening with your business today</p>
      </div>
      
      @if (!hasBusiness()) {
        <!-- No Business Registered - CTA -->
        <div class="bg-gradient-to-br from-blue-600 to-purple-600 rounded-3xl p-8 md:p-12 text-white mb-8 animate-slide-up relative overflow-hidden">
          <!-- Background Pattern -->
          <div class="absolute inset-0 opacity-10">
            <div class="absolute top-0 right-0 w-64 h-64 rounded-full border-2 border-white transform translate-x-1/2 -translate-y-1/2"></div>
            <div class="absolute bottom-0 left-0 w-96 h-96 rounded-full border-2 border-white transform -translate-x-1/2 translate-y-1/2"></div>
          </div>
          
          <div class="relative z-10 flex flex-col md:flex-row items-center gap-8">
            <div class="flex-1">
              <div class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/20 backdrop-blur-sm mb-6">
                <span class="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
                <span class="text-sm font-medium">Get started in 5 minutes</span>
              </div>
              
              <h2 class="text-3xl md:text-4xl font-bold mb-4">
                Register Your Business & Go Live Today!
              </h2>
              <p class="text-lg text-white/80 mb-8 max-w-xl">
                Set up your AI-powered WhatsApp assistant and start delighting customers with instant, accurate responses 24/7.
              </p>
              
              <a routerLink="/my/business/register" class="inline-flex items-center gap-2 px-8 py-4 bg-white text-blue-600 rounded-xl font-bold text-lg hover:bg-gray-100 transition-all hover:scale-105 shadow-xl">
                Register Your Business
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
                </svg>
              </a>
            </div>
            
            <div class="hidden md:block">
              <img src="happy_business_owner.png" alt="Happy Business Owner" class="w-64 h-64 object-contain animate-float">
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
      } @else {
        <!-- Business Registered - Show Dashboard -->
        <!-- Status Card -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-8 animate-slide-up">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="flex items-center gap-4">
              <div class="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center text-white text-2xl font-bold">
                {{ businessInitials() }}
              </div>
              <div>
                <h2 class="text-xl font-bold text-gray-900">{{ businessName() }}</h2>
                <div class="flex items-center gap-2 mt-1">
                  <span [class]="statusLabel().class">
                    <span class="w-2 h-2 rounded-full" [class]="statusDotClass()"></span>
                    {{ statusLabel().text }}
                  </span>
                  <span class="text-gray-500">•</span>
                  <span class="text-gray-600">{{ businessCategory() }}</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-3">
              <a routerLink="/my/business" class="btn-secondary btn-sm">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                </svg>
                Edit Business
              </a>
              <button class="btn-primary btn-sm">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/>
                </svg>
                Test Assistant
              </button>
            </div>
          </div>
        </div>
        
        <!-- Stats Grid -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          @for (stat of stats(); track stat.label) {
            <div class="stat-card" [class]="stat.gradient">
              <div class="relative z-10">
                <p class="text-white/80 text-sm font-medium mb-1">{{ stat.label }}</p>
                <p class="text-3xl font-bold">{{ stat.value }}</p>
                <p class="text-white/70 text-sm mt-2">{{ stat.change }}</p>
              </div>
            </div>
          }
        </div>
        
        <!-- Recent Activity & Quick Actions -->
        <div class="grid lg:grid-cols-3 gap-6">
          <!-- Recent Conversations -->
          <div class="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 class="font-bold text-gray-900">Recent Conversations</h3>
              <a href="#" class="text-sm text-blue-600 hover:text-blue-700 font-medium">View All</a>
            </div>
            @if (recentConversations().length > 0) {
              <div class="divide-y divide-gray-100">
                @for (conversation of recentConversations(); track conversation.id) {
                  <div class="px-6 py-4 hover:bg-gray-50 transition-colors">
                    <div class="flex items-start gap-4">
                      <div class="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 font-medium flex-shrink-0">
                        {{ conversation.initials }}
                      </div>
                      <div class="flex-1 min-w-0">
                        <div class="flex items-center justify-between gap-2">
                          <p class="font-medium text-gray-900 truncate">{{ conversation.phone }}</p>
                          <span class="text-xs text-gray-500 flex-shrink-0">{{ conversation.time }}</span>
                        </div>
                        <p class="text-sm text-gray-600 truncate mt-1">{{ conversation.lastMessage }}</p>
                      </div>
                    </div>
                  </div>
                }
              </div>
            } @else {
              <!-- Empty State -->
              <div class="px-6 py-12 text-center">
                <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
                  <svg class="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/>
                  </svg>
                </div>
                <h4 class="font-medium text-gray-900 mb-1">No conversations yet</h4>
                <p class="text-sm text-gray-500">Conversations will appear here once customers start messaging</p>
              </div>
            }
          </div>
          
          <!-- Quick Actions -->
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h3 class="font-bold text-gray-900 mb-4">Quick Actions</h3>
            <div class="space-y-3">
              @for (action of quickActions; track action.label) {
                <a [routerLink]="action.link" class="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors group">
                  <div class="w-10 h-10 rounded-xl flex items-center justify-center" [class]="action.bgColor">
                    <span [innerHTML]="action.icon"></span>
                  </div>
                  <div class="flex-1">
                    <p class="font-medium text-gray-900 group-hover:text-blue-600 transition-colors">{{ action.label }}</p>
                    <p class="text-xs text-gray-500">{{ action.description }}</p>
                  </div>
                  <svg class="w-5 h-5 text-gray-400 group-hover:text-blue-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
                  </svg>
                </a>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    :host {
      display: block;
    }
  `]
})
export class OwnerDashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly businessService = inject(BusinessService);
  
  // Business state
  hasBusiness = signal(false);
  business = signal<Business | null>(null);
  analytics = signal<BusinessAnalytics | null>(null);
  isLoading = signal(true);
  
  businessName = computed(() => this.business()?.business_name || 'Your Business');
  businessStatus = computed(() => this.business()?.status || BusinessStatus.DRAFT);
  
  // Get business category from domain/subdomain
  businessCategory = computed(() => {
    const biz = this.business();
    if (!biz) return '';
    
    // Use subdomain name if available, fallback to domain, then category
    if (biz.subdomain) {
      return getSubdomainName(biz.domain, biz.subdomain);
    }
    if (biz.domain) {
      return getDomainName(biz.domain);
    }
    // Legacy: use category field
    return biz.category || '';
  });
  
  firstName = computed(() => {
    const name = this.authService.currentUser()?.name || 'User';
    return name.split(' ')[0];
  });
  
  businessInitials = computed(() => {
    return this.businessName().split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  });
  
  statusLabel = computed(() => {
    const status = this.businessStatus();
    const labels: Record<string, { text: string; class: string }> = {
      'draft': { text: 'Draft', class: 'badge-gray' },
      'pending': { text: 'Pending Review', class: 'badge-warning' },
      'verified': { text: 'Verified', class: 'badge-info' },
      'live': { text: 'Live', class: 'badge-success' },
      'suspended': { text: 'Suspended', class: 'badge-error' }
    };
    return labels[status] || labels['draft'];
  });
  
  statusDotClass = computed(() => {
    const status = this.businessStatus();
    const dotClasses: Record<string, string> = {
      'draft': 'bg-gray-400',
      'pending': 'bg-yellow-500',
      'verified': 'bg-blue-500',
      'live': 'bg-green-500',
      'suspended': 'bg-red-500'
    };
    return dotClasses[status] || 'bg-gray-400';
  });
  
  // Stats computed from analytics
  stats = computed(() => {
    const data = this.analytics();
    if (!data) {
      return [
        { label: 'Total Conversations', value: '0', change: 'No data yet', gradient: 'gradient-primary' },
        { label: 'Messages Today', value: '0', change: 'Start chatting!', gradient: 'gradient-purple' },
        { label: 'Avg Response Time', value: '-', change: 'N/A', gradient: 'gradient-success' },
        { label: 'Customer Satisfaction', value: '-', change: 'N/A', gradient: 'gradient-warning' }
      ];
    }
    return [
      { label: 'Total Conversations', value: data.summary.total_conversations.toLocaleString(), change: 'Last 30 days', gradient: 'gradient-primary' },
      { label: 'Total Messages', value: data.summary.total_messages.toLocaleString(), change: `${data.summary.unique_customers} unique customers`, gradient: 'gradient-purple' },
      { label: 'Avg Response Time', value: `${(data.summary.avg_response_time_ms / 1000).toFixed(1)}s`, change: 'Lightning fast ⚡', gradient: 'gradient-success' },
      { label: 'Satisfaction Score', value: `${data.summary.satisfaction_score}/5`, change: 'Based on feedback', gradient: 'gradient-warning' }
    ];
  });
  
  benefits = [
    {
      icon: '⚡',
      title: 'Instant Responses',
      description: 'Your customers get answers in under 3 seconds, any time of day.',
      bgColor: 'bg-yellow-100',
      delay: '0.1s'
    },
    {
      icon: '🎯',
      title: '100% Accurate',
      description: 'Only uses your verified business data. No wrong information.',
      bgColor: 'bg-blue-100',
      delay: '0.2s'
    },
    {
      icon: '📈',
      title: 'Grow Sales',
      description: 'Never miss a customer inquiry. Convert more leads into sales.',
      bgColor: 'bg-green-100',
      delay: '0.3s'
    }
  ];
  
  recentConversations = signal<Array<{ id: number; phone: string; initials: string; lastMessage: string; time: string }>>([]);
  // TODO: Fetch from /businesses/me/conversations API when available
  
  quickActions = [
    {
      label: 'Update Menu',
      description: 'Add or edit menu items',
      link: '/my/business',
      bgColor: 'bg-blue-100',
      icon: '<svg class="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>'
    },
    {
      label: 'Add Promotion',
      description: 'Create a new offer',
      link: '/my/business',
      bgColor: 'bg-green-100',
      icon: '<svg class="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/></svg>'
    },
    {
      label: 'View Analytics',
      description: 'See detailed insights',
      link: '/my/analytics',
      bgColor: 'bg-purple-100',
      icon: '<svg class="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>'
    },
    {
      label: 'Get Support',
      description: 'Contact our team',
      link: '/my/settings',
      bgColor: 'bg-orange-100',
      icon: '<svg class="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z"/></svg>'
    }
  ];
  
  ngOnInit(): void {
    this.loadDashboardData();
  }
  
  private loadDashboardData(): void {
    this.isLoading.set(true);
    
    // Always try to fetch business from API
    // The JWT token contains business_id (if registered), backend uses that
    // Don't rely on user.business_id in memory - it may be stale after registration
    this.businessService.getMyBusiness().subscribe({
      next: (business) => {
        if (business) {
          this.business.set(business);
          this.hasBusiness.set(true);
          
          // Update user's business_id in auth service for consistency
          if (business.business_id) {
            this.authService.updateUserBusiness(business.business_id);
          }
          
          // Fetch analytics
          this.businessService.getAnalytics().subscribe({
            next: (analytics) => {
              this.analytics.set(analytics);
              this.isLoading.set(false);
            },
            error: () => {
              // Analytics might not be available yet
              this.isLoading.set(false);
            }
          });
        } else {
          this.hasBusiness.set(false);
          this.isLoading.set(false);
        }
      },
      error: (err) => {
        // 404 means no business registered, which is fine
        console.log('No business found or error:', err);
        this.hasBusiness.set(false);
        this.isLoading.set(false);
      }
    });
  }
}
