/**
 * Dashboard Component
 * Beautiful dashboard with stats, charts, and quick actions
 */

import { Component, inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { BusinessStore } from '../../core/store';
import { BusinessStatus } from '../../core/models';
import { CardComponent, ButtonComponent, StatusBadgeComponent, SpinnerComponent } from '../../shared/components';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    LucideAngularModule,
    CardComponent,
    ButtonComponent,
    StatusBadgeComponent,
    SpinnerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-container">
      <!-- Welcome Banner with Background -->
      <div class="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-blue-500 to-purple-600 p-8 mb-8 text-white animate-slide-up">
        <!-- Animated Background Pattern -->
        <div class="absolute inset-0 opacity-10">
          <div class="absolute inset-0" style="background-image: url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'1\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E');"></div>
        </div>
        
        <!-- Floating Orbs -->
        <div class="absolute top-4 right-4 w-32 h-32 bg-white/10 rounded-full blur-3xl animate-float"></div>
        <div class="absolute bottom-4 left-1/3 w-24 h-24 bg-purple-400/20 rounded-full blur-2xl animate-float" style="animation-delay: 0.5s"></div>
        <div class="absolute top-1/2 right-1/4 w-20 h-20 bg-blue-300/20 rounded-full blur-xl animate-float" style="animation-delay: 1s"></div>
        
        <!-- Illustration -->
        <div class="absolute right-8 top-1/2 -translate-y-1/2 hidden lg:block opacity-20">
          <svg width="200" height="200" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="100" cy="100" r="80" stroke="white" stroke-width="2" stroke-dasharray="5 5"/>
            <circle cx="100" cy="100" r="60" stroke="white" stroke-width="2"/>
            <circle cx="100" cy="100" r="40" fill="white" fill-opacity="0.3"/>
            <path d="M100 60V140M60 100H140" stroke="white" stroke-width="3" stroke-linecap="round"/>
          </svg>
        </div>
        
        <div class="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <div class="flex items-center gap-2 mb-2">
              <span class="px-3 py-1 bg-white/20 rounded-full text-xs font-semibold backdrop-blur-sm animate-pulse">
                ✨ Welcome back
              </span>
            </div>
            <h1 class="text-3xl lg:text-4xl font-bold mb-2">Good morning, Admin!</h1>
            <p class="text-blue-100 text-lg max-w-xl">
              Your AI assistants handled <span class="font-bold text-white">1,247 conversations</span> yesterday. 
              Here's what's happening with your businesses.
            </p>
          </div>
          
          <div class="flex flex-col sm:flex-row gap-3">
            <a 
              routerLink="/register"
              class="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white text-blue-600 font-semibold rounded-xl shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
            >
              <lucide-icon name="plus" [size]="20"></lucide-icon>
              Register Business
            </a>
            <button class="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white/20 text-white font-semibold rounded-xl backdrop-blur-sm hover:bg-white/30 transition-all duration-200">
              <lucide-icon name="play" [size]="20"></lucide-icon>
              Watch Demo
            </button>
          </div>
        </div>
      </div>
      
      <!-- Stats Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <!-- Total Businesses -->
        <div class="stat-card gradient-primary shadow-xl shadow-blue-500/20" style="animation-delay: 0.1s">
          <div class="flex items-start justify-between mb-4">
            <div class="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
              <lucide-icon name="building-2" [size]="24"></lucide-icon>
            </div>
            <span class="px-2 py-1 bg-white/20 rounded-lg text-xs font-semibold backdrop-blur-sm">
              +12%
            </span>
          </div>
          <p class="text-white/80 text-sm font-medium mb-1">Total Businesses</p>
          <p class="text-4xl font-bold">{{ store.totalCount() || 24 }}</p>
          <div class="mt-4 pt-4 border-t border-white/20">
            <a routerLink="/businesses" class="text-sm font-medium hover:underline flex items-center gap-1">
              View all
              <lucide-icon name="arrow-right" [size]="14"></lucide-icon>
            </a>
          </div>
        </div>
        
        <!-- Live Businesses -->
        <div class="stat-card gradient-success shadow-xl shadow-emerald-500/20" style="animation-delay: 0.2s">
          <div class="flex items-start justify-between mb-4">
            <div class="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
              <lucide-icon name="check-circle" [size]="24"></lucide-icon>
            </div>
            <span class="flex items-center gap-1 px-2 py-1 bg-white/20 rounded-lg text-xs font-semibold backdrop-blur-sm">
              <span class="w-2 h-2 bg-white rounded-full animate-pulse"></span>
              Live
            </span>
          </div>
          <p class="text-white/80 text-sm font-medium mb-1">Active & Live</p>
          <p class="text-4xl font-bold">{{ store.businessesByStatus().live.length || 18 }}</p>
          <div class="mt-4 pt-4 border-t border-white/20">
            <p class="text-sm">Serving customers 24/7</p>
          </div>
        </div>
        
        <!-- Pending Review -->
        <div class="stat-card gradient-warning shadow-xl shadow-amber-500/20" style="animation-delay: 0.3s">
          <div class="flex items-start justify-between mb-4">
            <div class="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
              <lucide-icon name="clock" [size]="24"></lucide-icon>
            </div>
            <span class="px-2 py-1 bg-white/20 rounded-lg text-xs font-semibold backdrop-blur-sm">
              Action needed
            </span>
          </div>
          <p class="text-white/80 text-sm font-medium mb-1">Pending Review</p>
          <p class="text-4xl font-bold">{{ store.businessesByStatus().pending.length || 3 }}</p>
          <div class="mt-4 pt-4 border-t border-white/20">
            <a routerLink="/businesses" [queryParams]="{status: 'pending'}" class="text-sm font-medium hover:underline flex items-center gap-1">
              Review now
              <lucide-icon name="arrow-right" [size]="14"></lucide-icon>
            </a>
          </div>
        </div>
        
        <!-- Conversations -->
        <div class="stat-card gradient-purple shadow-xl shadow-purple-500/20" style="animation-delay: 0.4s">
          <div class="flex items-start justify-between mb-4">
            <div class="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
              <lucide-icon name="message-circle" [size]="24"></lucide-icon>
            </div>
            <span class="px-2 py-1 bg-white/20 rounded-lg text-xs font-semibold backdrop-blur-sm">
              Today
            </span>
          </div>
          <p class="text-white/80 text-sm font-medium mb-1">Conversations</p>
          <p class="text-4xl font-bold">1,247</p>
          <div class="mt-4 pt-4 border-t border-white/20">
            <p class="text-sm">98.5% satisfaction rate</p>
          </div>
        </div>
      </div>
      
      <!-- Main Content Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Recent Businesses -->
        <div class="lg:col-span-2">
          <div class="card">
            <div class="card-header flex items-center justify-between">
              <div>
                <h2 class="text-lg font-bold text-gray-900">Recent Businesses</h2>
                <p class="text-sm text-gray-500 mt-0.5">Latest registered businesses</p>
              </div>
              <a 
                routerLink="/businesses"
                class="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
              >
                View all
                <lucide-icon name="arrow-right" [size]="16"></lucide-icon>
              </a>
            </div>
            
            <div class="card-body p-0">
              @if (store.isLoadingList()) {
                <div class="flex items-center justify-center py-16">
                  <app-spinner size="lg" text="Loading businesses..."></app-spinner>
                </div>
              } @else if (store.businesses().length === 0) {
                <div class="text-center py-16 px-6">
                  <div class="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gray-100 flex items-center justify-center">
                    <lucide-icon name="building-2" [size]="40" class="text-gray-300"></lucide-icon>
                  </div>
                  <h3 class="text-lg font-semibold text-gray-900 mb-2">No businesses yet</h3>
                  <p class="text-gray-500 mb-6 max-w-sm mx-auto">Get started by registering your first business to enable AI-powered customer support.</p>
                  <a 
                    routerLink="/register"
                    class="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white font-semibold rounded-xl shadow-lg shadow-blue-500/30 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
                  >
                    <lucide-icon name="plus" [size]="20"></lucide-icon>
                    Register Business
                  </a>
                </div>
              } @else {
                <div class="divide-y divide-gray-100">
                  @for (business of store.businesses().slice(0, 5); track business.business_id; let i = $index) {
                    <a 
                      [routerLink]="['/businesses', business.business_id]"
                      class="flex items-center justify-between p-5 hover:bg-blue-50/50 transition-all duration-200 group"
                      [style.animation-delay]="(i * 0.1) + 's'"
                    >
                      <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center group-hover:scale-105 transition-transform duration-200">
                          <lucide-icon name="store" [size]="24" class="text-gray-500"></lucide-icon>
                        </div>
                        <div>
                          <p class="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">{{ business.business_name }}</p>
                          <div class="flex items-center gap-2 mt-1">
                            <lucide-icon name="map-pin" [size]="14" class="text-gray-400"></lucide-icon>
                            <span class="text-sm text-gray-500">{{ business.location.city }}, {{ business.location.area }}</span>
                          </div>
                        </div>
                      </div>
                      <div class="flex items-center gap-3">
                        <app-status-badge [status]="business.status"></app-status-badge>
                        <lucide-icon name="chevron-right" [size]="20" class="text-gray-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all duration-200"></lucide-icon>
                      </div>
                    </a>
                  }
                </div>
              }
            </div>
          </div>
        </div>
        
        <!-- Right Sidebar -->
        <div class="space-y-6">
          <!-- Pending Approvals -->
          <div class="card">
            <div class="card-header">
              <div class="flex items-center gap-3">
                <div class="p-2 bg-amber-100 rounded-xl">
                  <lucide-icon name="clock" [size]="20" class="text-amber-600"></lucide-icon>
                </div>
                <div>
                  <h2 class="text-lg font-bold text-gray-900">Pending Approvals</h2>
                  <p class="text-sm text-gray-500">Needs your attention</p>
                </div>
              </div>
            </div>
            
            <div class="card-body">
              @if (pendingBusinesses.length === 0) {
                <div class="text-center py-8">
                  <div class="w-16 h-16 mx-auto mb-3 rounded-2xl bg-emerald-100 flex items-center justify-center">
                    <lucide-icon name="check-circle" [size]="32" class="text-emerald-500"></lucide-icon>
                  </div>
                  <p class="font-semibold text-gray-900">All caught up!</p>
                  <p class="text-sm text-gray-500 mt-1">No pending approvals</p>
                </div>
              } @else {
                <div class="space-y-3">
                  @for (business of pendingBusinesses.slice(0, 3); track business.business_id) {
                    <div class="p-4 bg-amber-50 rounded-xl border border-amber-100 hover:border-amber-200 transition-colors">
                      <div class="flex items-start justify-between">
                        <div>
                          <p class="font-semibold text-gray-900">{{ business.business_name }}</p>
                          <p class="text-sm text-gray-500 mt-0.5">{{ business.category }}</p>
                        </div>
                        <a 
                          [routerLink]="['/businesses', business.business_id]"
                          class="px-3 py-1.5 bg-white text-amber-700 text-sm font-semibold rounded-lg border border-amber-200 hover:bg-amber-50 transition-colors"
                        >
                          Review
                        </a>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          </div>
          
          <!-- Quick Actions -->
          <div class="card">
            <div class="card-header">
              <h2 class="text-lg font-bold text-gray-900">Quick Actions</h2>
            </div>
            
            <div class="card-body space-y-2">
              <a 
                routerLink="/register"
                class="flex items-center gap-4 p-4 rounded-xl hover:bg-blue-50 transition-all duration-200 group"
              >
                <div class="p-3 bg-blue-100 rounded-xl group-hover:bg-blue-200 transition-colors">
                  <lucide-icon name="plus" [size]="20" class="text-blue-600"></lucide-icon>
                </div>
                <div class="flex-1">
                  <p class="font-semibold text-gray-900">Register Business</p>
                  <p class="text-sm text-gray-500">Add a new business</p>
                </div>
                <lucide-icon name="chevron-right" [size]="20" class="text-gray-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all duration-200"></lucide-icon>
              </a>
              
              <a 
                routerLink="/businesses"
                class="flex items-center gap-4 p-4 rounded-xl hover:bg-purple-50 transition-all duration-200 group"
              >
                <div class="p-3 bg-purple-100 rounded-xl group-hover:bg-purple-200 transition-colors">
                  <lucide-icon name="list" [size]="20" class="text-purple-600"></lucide-icon>
                </div>
                <div class="flex-1">
                  <p class="font-semibold text-gray-900">View All Businesses</p>
                  <p class="text-sm text-gray-500">Manage existing businesses</p>
                </div>
                <lucide-icon name="chevron-right" [size]="20" class="text-gray-300 group-hover:text-purple-500 group-hover:translate-x-1 transition-all duration-200"></lucide-icon>
              </a>
              
              <a 
                routerLink="/tools"
                class="flex items-center gap-4 p-4 rounded-xl hover:bg-emerald-50 transition-all duration-200 group"
              >
                <div class="p-3 bg-emerald-100 rounded-xl group-hover:bg-emerald-200 transition-colors">
                  <lucide-icon name="wrench" [size]="20" class="text-emerald-600"></lucide-icon>
                </div>
                <div class="flex-1">
                  <p class="font-semibold text-gray-900">Tool Configuration</p>
                  <p class="text-sm text-gray-500">Manage AI tools</p>
                </div>
                <lucide-icon name="chevron-right" [size]="20" class="text-gray-300 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all duration-200"></lucide-icon>
              </a>
            </div>
          </div>
          
          <!-- Performance Card -->
          <div class="card overflow-hidden">
            <div class="p-6 bg-gradient-to-br from-gray-900 to-gray-800 text-white">
              <div class="flex items-center justify-between mb-4">
                <h3 class="font-bold">AI Performance</h3>
                <span class="px-2 py-1 bg-emerald-500/20 text-emerald-400 text-xs font-semibold rounded-lg">Excellent</span>
              </div>
              
              <div class="space-y-4">
                <div>
                  <div class="flex items-center justify-between text-sm mb-2">
                    <span class="text-gray-400">Response Accuracy</span>
                    <span class="font-semibold">98.5%</span>
                  </div>
                  <div class="h-2 bg-gray-700 rounded-full overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full" style="width: 98.5%"></div>
                  </div>
                </div>
                
                <div>
                  <div class="flex items-center justify-between text-sm mb-2">
                    <span class="text-gray-400">Avg Response Time</span>
                    <span class="font-semibold">1.2s</span>
                  </div>
                  <div class="h-2 bg-gray-700 rounded-full overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-blue-500 to-blue-400 rounded-full" style="width: 85%"></div>
                  </div>
                </div>
                
                <div>
                  <div class="flex items-center justify-between text-sm mb-2">
                    <span class="text-gray-400">Customer Satisfaction</span>
                    <span class="font-semibold">4.8/5</span>
                  </div>
                  <div class="h-2 bg-gray-700 rounded-full overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-purple-500 to-purple-400 rounded-full" style="width: 96%"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  readonly store = inject(BusinessStore);
  
  ngOnInit(): void {
    this.store.loadBusinesses({ page_size: 10 });
  }
  
  get pendingBusinesses() {
    return this.store.businessesByStatus().pending;
  }
}
