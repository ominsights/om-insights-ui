/**
 * Owner Dashboard Component
 * Shows state-based UI depending on business status
 * 
 * States:
 * - NO BUSINESS: Show "Register Your Business" CTA
 * - DRAFT: Show "Complete Setup" (if URLs missing) - rare case
 * - ENRICHING: Show progress spinner with crawling status
 * - PENDING_REVIEW: Show "Review Your Profile" CTA
 * - VERIFIED: Show "Go Live" CTA
 * - LIVE: Show full dashboard with stats
 * - SUSPENDED: Show suspended message
 */

import { Component, inject, computed, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { BusinessService, BusinessAnalytics } from '../../../core/services/business.service';
import { EnrichmentService } from '../../../core/services/enrichment.service';
import { 
  Business, 
  BusinessStatus, 
  EnrichmentData,
  getDomainName, 
  getSubdomainName 
} from '../../../core/models/business.model';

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
                <span class="text-sm font-medium">Get started in 5 minutes</span>
              </div>
              
              <h2 class="text-3xl md:text-4xl font-bold mb-4">
                Register Your Business & Go Live Today!
              </h2>
              <p class="text-lg text-white/80 mb-8 max-w-xl">
                Set up your AI-powered WhatsApp assistant. We'll automatically crawl your website to build your business profile.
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
      }
      
      <!-- HAS BUSINESS - Show state-based UI -->
      @else {
        <!-- Business Header Card (shown for all states except enriching) -->
        @if (businessStatus() !== 'enriching') {
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6 animate-slide-up">
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div class="flex items-center gap-4">
                <div class="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center text-white text-2xl font-bold">
                  {{ businessInitials() }}
                </div>
                <div>
                  <h2 class="text-xl font-bold text-gray-900">{{ business()?.business_name }}</h2>
                  <div class="flex items-center gap-2 mt-1">
                    <span [class]="getStatusBadgeClass()">
                      <span class="w-2 h-2 rounded-full" [class]="getStatusDotClass()"></span>
                      {{ getStatusLabel() }}
                    </span>
                    <span class="text-gray-500">•</span>
                    <span class="text-gray-600">{{ businessCategory() }}</span>
                  </div>
                </div>
              </div>
              <a routerLink="/my/business" class="btn-secondary btn-sm">
                View Details
              </a>
            </div>
          </div>
        }

        <!-- STATE: ENRICHING - AI Setup in Progress -->
        @if (businessStatus() === 'enriching') {
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 mb-8 animate-slide-up">
            <div class="text-center max-w-lg mx-auto">
              
              <!-- Error State -->
              @if (enrichmentError()) {
                <div class="w-20 h-20 mx-auto mb-6 rounded-full bg-red-100 flex items-center justify-center">
                  <svg class="w-10 h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                  </svg>
                </div>
                <h2 class="text-2xl font-bold text-gray-900 mb-2">Setup Issue</h2>
                <p class="text-gray-600 mb-6">{{ enrichmentError() }}</p>
                <button (click)="retryEnrichment()" class="inline-flex items-center gap-2 px-6 py-3 gradient-primary text-white rounded-xl font-semibold hover:opacity-90 transition-all">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
                  </svg>
                  Retry Setup
                </button>
              } @else {
                <!-- Normal Progress State -->
                <div class="w-20 h-20 mx-auto mb-6 rounded-full bg-blue-100 flex items-center justify-center">
                  <svg class="w-10 h-10 text-blue-600 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                  </svg>
                </div>
                
                <h2 class="text-2xl font-bold text-gray-900 mb-2">Setting up your AI Assistant...</h2>
                <p class="text-gray-600 mb-2">{{ business()?.business_name }}</p>
                <p class="text-gray-500 text-sm mb-8">We're crawling your website and gathering business information</p>
                
                <!-- Progress Bar -->
                <div class="w-full bg-gray-200 rounded-full h-3 mb-6">
                  <div 
                    class="gradient-primary h-3 rounded-full transition-all duration-500"
                    [style.width.%]="enrichmentProgress()"
                  ></div>
                </div>
                
                <!-- Progress Steps -->
                <div class="space-y-3 text-left">
                  @for (step of enrichmentSteps(); track step.label) {
                    <div class="flex items-center gap-3">
                      @if (step.status === 'completed' || step.status === 'skipped') {
                        <div class="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center">
                          <svg class="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                          </svg>
                        </div>
                      } @else if (step.status === 'in_progress') {
                        <div class="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
                          <svg class="w-4 h-4 text-blue-600 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                          </svg>
                        </div>
                      } @else if (step.status === 'failed') {
                        <div class="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center">
                          <svg class="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                          </svg>
                        </div>
                      } @else {
                        <div class="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center">
                          <div class="w-2 h-2 rounded-full bg-gray-400"></div>
                        </div>
                      }
                      <span [class]="step.status === 'completed' || step.status === 'skipped' ? 'text-green-700' : step.status === 'in_progress' ? 'text-blue-700' : step.status === 'failed' ? 'text-red-600' : 'text-gray-500'">
                        {{ step.label }}
                      </span>
                    </div>
                  }
                </div>
                
                <p class="text-sm text-gray-500 mt-6">This usually takes 2-5 minutes. You can leave and come back.</p>
              }
            </div>
          </div>
        }
        
        <!-- STATE: PENDING_REVIEW - AI Setup Complete, Review Required -->
        @else if (businessStatus() === 'pending_review') {
          <div class="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl border border-green-200 p-8 mb-6 animate-slide-up">
            <div class="flex flex-col md:flex-row items-center gap-6">
              <div class="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                <svg class="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <div class="flex-1 text-center md:text-left">
                <h2 class="text-2xl font-bold text-gray-900 mb-2">✅ AI Setup Complete!</h2>
                <p class="text-gray-600 mb-4">We've gathered information about your business. Please review and make any corrections before going live.</p>
                <a routerLink="/my/business/review" class="inline-flex items-center gap-2 px-6 py-3 gradient-primary text-white rounded-xl font-semibold hover:opacity-90 transition-all">
                  Review & Edit Profile
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
                  </svg>
                </a>
              </div>
            </div>
          </div>
        }
        
        <!-- STATE: VERIFIED - Ready to Go Live -->
        @else if (businessStatus() === 'verified') {
          <div class="bg-gradient-to-br from-purple-50 to-blue-50 rounded-2xl border border-purple-200 p-8 mb-6 animate-slide-up">
            <div class="flex flex-col md:flex-row items-center gap-6">
              <div class="w-20 h-20 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                <span class="text-4xl">🎉</span>
              </div>
              <div class="flex-1 text-center md:text-left">
                <h2 class="text-2xl font-bold text-gray-900 mb-2">Your profile is verified!</h2>
                <p class="text-gray-600 mb-4">Everything looks great. Ready to activate your AI assistant?</p>
                <button (click)="goLive()" class="inline-flex items-center gap-2 px-6 py-3 gradient-primary text-white rounded-xl font-semibold hover:opacity-90 transition-all" [disabled]="isGoingLive()">
                  @if (isGoingLive()) {
                    <svg class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                    </svg>
                    Going Live...
                  } @else {
                    Go Live Now
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/>
                    </svg>
                  }
                </button>
              </div>
            </div>
          </div>
        }
        
        <!-- STATE: DRAFT/PENDING - Brief waiting state -->
        @else if (businessStatus() === 'draft' || businessStatus() === 'pending') {
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 mb-6 animate-slide-up">
            <div class="flex flex-col md:flex-row items-center gap-6">
              <div class="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                <svg class="w-8 h-8 text-blue-600 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <div class="flex-1 text-center md:text-left">
                <h2 class="text-xl font-bold text-gray-900 mb-2">Setting up your business...</h2>
                <p class="text-gray-600">We're preparing your AI assistant. This should only take a moment.</p>
              </div>
            </div>
          </div>
        }
        
        <!-- STATE: LIVE - Full Dashboard -->
        @else if (businessStatus() === 'live') {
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
              <div class="px-6 py-12 text-center">
                <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
                  <svg class="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/>
                  </svg>
                </div>
                <h4 class="font-medium text-gray-900 mb-1">No conversations yet</h4>
                <p class="text-sm text-gray-500">Conversations will appear here once customers start messaging</p>
              </div>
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
        
        <!-- STATE: SUSPENDED -->
        @else if (businessStatus() === 'suspended') {
          <div class="bg-red-50 border border-red-200 rounded-2xl p-8 mb-6 text-center animate-slide-up">
            <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
              <svg class="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
              </svg>
            </div>
            <h2 class="text-xl font-bold text-gray-900 mb-2">Business Suspended</h2>
            <p class="text-gray-600">Your business has been temporarily suspended. Please contact support for assistance.</p>
          </div>
        }
        
        <!-- STATE: PENDING (Legacy) -->
        @else if (businessStatus() === 'pending') {
          <div class="bg-yellow-50 border border-yellow-200 rounded-2xl p-8 mb-6 text-center animate-slide-up">
            <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-yellow-100 flex items-center justify-center">
              <svg class="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
            </div>
            <h2 class="text-xl font-bold text-gray-900 mb-2">Pending Review</h2>
            <p class="text-gray-600">Your business is being reviewed. We will notify you once it is approved.</p>
          </div>
        }
      }
    </div>
  `,
  styles: [`:host { display: block; }`]
})

export class OwnerDashboardComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly businessService = inject(BusinessService);
  private readonly enrichmentService = inject(EnrichmentService);
  
  private pollingInterval: any = null;
  private pollingAttempts = 0;
  private readonly MAX_POLLING_ATTEMPTS = 60; // 5 minutes at 5-second intervals
  private readonly POLLING_INTERVAL_MS = 5000;
  
  // State
  business = signal<Business | null>(null);
  enrichment = signal<EnrichmentData | null>(null);
  analytics = signal<BusinessAnalytics | null>(null);
  isLoading = signal(true);
  isGoingLive = signal(false);
  enrichmentError = signal<string | null>(null);
  
  // Computed
  hasBusiness = computed(() => !!this.business());
  businessStatus = computed(() => this.business()?.status || 'draft');
  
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
  
  // Enrichment progress (0-100)
  enrichmentProgress = computed(() => {
    const enr = this.enrichment();
    if (!enr?.progress) return 10; // Show some progress even without data
    
    const steps = [
      enr.progress.website_crawl,
      enr.progress.google_parse,
      enr.progress.document_parse,
      enr.progress.ai_generation
    ];
    
    const completed = steps.filter(s => s === 'completed').length;
    const inProgress = steps.filter(s => s === 'in_progress').length;
    
    return Math.max(10, Math.round((completed * 25) + (inProgress * 12.5)));
  });
  
  enrichmentSteps = computed(() => {
    const enr = this.enrichment();
    const progress = enr?.progress;
    
    return [
      { label: 'Crawling website...', status: progress?.website_crawl || 'pending' },
      { label: 'Fetching Google Business data...', status: progress?.google_parse || 'pending' },
      { label: 'Processing documents...', status: progress?.document_parse || 'pending' },
      { label: 'Generating AI content...', status: progress?.ai_generation || 'pending' }
    ];
  });
  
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
      { label: 'Avg Response Time', value: `${(data.summary.avg_response_time_ms / 1000).toFixed(1)}s`, change: 'Lightning fast', gradient: 'gradient-success' },
      { label: 'Satisfaction Score', value: `${data.summary.satisfaction_score}/5`, change: 'Based on feedback', gradient: 'gradient-warning' }
    ];
  });
  
  benefits = [
    { icon: '⚡', title: 'Instant Responses', description: 'Your customers get answers in under 3 seconds, any time of day.', bgColor: 'bg-yellow-100', delay: '0.1s' },
    { icon: '🎯', title: '100% Accurate', description: 'Only uses your verified business data. No wrong information.', bgColor: 'bg-blue-100', delay: '0.2s' },
    { icon: '📈', title: 'Grow Sales', description: 'Never miss a customer inquiry. Convert more leads into sales.', bgColor: 'bg-green-100', delay: '0.3s' }
  ];
  
  quickActions = [
    { label: 'Update Business', description: 'Edit your profile', link: '/my/business', bgColor: 'bg-blue-100', icon: '<svg class="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>' },
    { label: 'View Analytics', description: 'See detailed insights', link: '/my/analytics', bgColor: 'bg-purple-100', icon: '<svg class="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>' },
    { label: 'Settings', description: 'Manage your account', link: '/my/settings', bgColor: 'bg-gray-100', icon: '<svg class="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>' }
  ];
  
  ngOnInit(): void {
    this.loadDashboardData();
  }
  
  ngOnDestroy(): void {
    this.stopPolling();
  }
  
  getStatusBadgeClass(): string {
    const status = this.businessStatus();
    switch (status) {
      case 'live': return 'badge-success';
      case 'verified': return 'badge-info';
      case 'pending_review': return 'badge-warning';
      case 'enriching': return 'badge-info';
      case 'suspended': return 'badge-danger';
      case 'draft': return 'badge-gray';
      default: return 'badge-gray';
    }
  }
  
  getStatusDotClass(): string {
    const status = this.businessStatus();
    switch (status) {
      case 'live': return 'bg-green-500';
      case 'verified': return 'bg-blue-500';
      case 'pending_review': return 'bg-yellow-500';
      case 'enriching': return 'bg-blue-500 animate-pulse';
      case 'suspended': return 'bg-red-500';
      default: return 'bg-gray-400';
    }
  }
  
  getStatusLabel(): string {
    const status = this.businessStatus();
    switch (status) {
      case 'live': return 'Live';
      case 'verified': return 'Verified';
      case 'pending_review': return 'Ready for Review';
      case 'enriching': return 'Setting Up...';
      case 'suspended': return 'Suspended';
      case 'draft': return 'Draft';
      case 'pending': return 'Pending';
      default: return status;
    }
  }
  
  private loadDashboardData(): void {
    this.isLoading.set(true);
    
    this.businessService.getMyBusiness().subscribe({
      next: (business) => {
        console.log('Dashboard loaded business:', business);
        
        if (business) {
          this.business.set(business);
          
          if (business.business_id) {
            this.authService.updateUserBusiness(business.business_id);
          }
          
          // If enriching, start polling for status updates
          if (business.status === 'enriching') {
            this.loadEnrichmentStatus();
            this.startPolling();
          }
          
          // If live, fetch analytics
          if (business.status === 'live') {
            this.loadAnalytics();
          }
        }
        
        this.isLoading.set(false);
      },
      error: (err) => {
        console.log('No business found:', err);
        this.business.set(null);
        this.isLoading.set(false);
      }
    });
  }
  
  private loadEnrichmentStatus(): void {
    this.enrichmentService.getEnrichment().subscribe({
      next: (data) => {
        console.log('Enrichment status:', data);
        this.enrichment.set(data);
        this.enrichmentError.set(null); // Clear any previous error
        
        // If enrichment completed, stop polling and refresh business
        if (data.status === 'completed') {
          this.stopPolling();
          this.businessService.getMyBusiness().subscribe(biz => {
            if (biz) this.business.set(biz);
          });
        }
        
        // If enrichment failed, stop polling and show error
        if (data.status === 'failed') {
          this.stopPolling();
          this.enrichmentError.set(data.error || 'Enrichment failed. Please try again.');
        }
      },
      error: (err) => {
        console.error('Failed to load enrichment status:', err);
        this.pollingAttempts++;
        
        // Stop polling after 3 consecutive errors
        if (this.pollingAttempts >= 3) {
          this.stopPolling();
          this.enrichmentError.set('Unable to check enrichment status. Please refresh the page.');
        }
      }
    });
  }
  
  private loadAnalytics(): void {
    this.businessService.getAnalytics().subscribe({
      next: (analytics) => this.analytics.set(analytics),
      error: () => {} // Analytics might not be available yet
    });
  }
  
  private startPolling(): void {
    this.stopPolling();
    this.pollingAttempts = 0;
    this.enrichmentError.set(null);
    
    this.pollingInterval = setInterval(() => {
      this.pollingAttempts++;
      
      // Stop after max attempts (timeout)
      if (this.pollingAttempts >= this.MAX_POLLING_ATTEMPTS) {
        this.stopPolling();
        this.enrichmentError.set('Enrichment is taking longer than expected. Please check back later.');
        return;
      }
      
      this.loadEnrichmentStatus();
    }, this.POLLING_INTERVAL_MS);
  }
  
  private stopPolling(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }
  
  retryEnrichment(): void {
    this.enrichmentError.set(null);
    this.enrichmentService.retryEnrichment().subscribe({
      next: () => {
        this.startPolling();
        this.loadEnrichmentStatus();
      },
      error: (err) => {
        console.error('Retry failed:', err);
        this.enrichmentError.set('Failed to retry. Please try again.');
      }
    });
  }
  
  goLive(): void {
    this.isGoingLive.set(true);
    
    this.enrichmentService.goLive().subscribe({
      next: () => {
        this.isGoingLive.set(false);
        this.loadDashboardData(); // Refresh to show live state
      },
      error: (err) => {
        console.error('Go live failed:', err);
        this.isGoingLive.set(false);
      }
    });
  }
}
