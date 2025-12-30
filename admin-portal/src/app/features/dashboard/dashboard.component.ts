/**
 * Admin Dashboard Component
 * Platform overview for OmInsights admins
 * 
 * STATUS: Skeleton/TODO - Needs backend APIs
 * 
 * TODO: Required APIs to implement:
 * - GET /v1/admin/businesses/stats - Platform statistics
 * - GET /v1/admin/businesses - List all businesses (paginated)
 * - GET /v1/admin/users - List all users
 * - GET /v1/admin/analytics - Platform-wide analytics
 * 
 * TODO: Features to add:
 * - Real-time stats from backend
 * - Business approval workflow
 * - User management
 * - Platform analytics charts
 */

import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 max-w-7xl mx-auto">
      <!-- Welcome Banner -->
      <div class="rounded-2xl bg-gradient-to-r from-blue-600 to-purple-600 p-8 mb-8 text-white">
        <h1 class="text-3xl font-bold mb-2">Welcome, Admin! 👋</h1>
        <p class="text-blue-100 text-lg">
          OmInsights Platform Management Dashboard
        </p>
        <p class="text-blue-200 text-sm mt-2">
          This dashboard is under development. Stats and features will be added as backend APIs are completed.
        </p>
      </div>
      
      <!-- Stats Grid - TODO: Connect to real API -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <!-- Total Businesses -->
        <div class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div class="flex items-center justify-between mb-4">
            <div class="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
              <svg class="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
              </svg>
            </div>
            <span class="px-2 py-1 bg-amber-100 text-amber-700 text-xs font-bold rounded-lg">TODO</span>
          </div>
          <p class="text-gray-500 text-sm mb-1">Total Businesses</p>
          <p class="text-3xl font-bold text-gray-900">--</p>
          <p class="text-xs text-gray-400 mt-2">Needs: GET /v1/admin/businesses/stats</p>
        </div>
        
        <!-- Live Businesses -->
        <div class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div class="flex items-center justify-between mb-4">
            <div class="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center">
              <svg class="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
            </div>
            <span class="px-2 py-1 bg-amber-100 text-amber-700 text-xs font-bold rounded-lg">TODO</span>
          </div>
          <p class="text-gray-500 text-sm mb-1">Live Businesses</p>
          <p class="text-3xl font-bold text-gray-900">--</p>
          <p class="text-xs text-gray-400 mt-2">Needs: GET /v1/admin/businesses/stats</p>
        </div>
        
        <!-- Pending Approval -->
        <div class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div class="flex items-center justify-between mb-4">
            <div class="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center">
              <svg class="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
            </div>
            <span class="px-2 py-1 bg-amber-100 text-amber-700 text-xs font-bold rounded-lg">TODO</span>
          </div>
          <p class="text-gray-500 text-sm mb-1">Pending Approval</p>
          <p class="text-3xl font-bold text-gray-900">--</p>
          <p class="text-xs text-gray-400 mt-2">Needs: GET /v1/admin/businesses/stats</p>
        </div>
        
        <!-- Total Users -->
        <div class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div class="flex items-center justify-between mb-4">
            <div class="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
              <svg class="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/>
              </svg>
            </div>
            <span class="px-2 py-1 bg-amber-100 text-amber-700 text-xs font-bold rounded-lg">TODO</span>
          </div>
          <p class="text-gray-500 text-sm mb-1">Total Users</p>
          <p class="text-3xl font-bold text-gray-900">--</p>
          <p class="text-xs text-gray-400 mt-2">Needs: GET /v1/admin/users</p>
        </div>
      </div>
      
      <!-- Main Content -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Recent Businesses - TODO -->
        <div class="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100">
          <div class="p-6 border-b border-gray-100">
            <div class="flex items-center justify-between">
              <div>
                <h2 class="text-lg font-bold text-gray-900">Recent Businesses</h2>
                <p class="text-sm text-gray-500">Latest registered businesses</p>
              </div>
              <span class="px-3 py-1 bg-amber-100 text-amber-700 text-xs font-bold rounded-lg">TODO</span>
            </div>
          </div>
          <div class="p-12 text-center">
            <div class="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gray-100 flex items-center justify-center">
              <svg class="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
              </svg>
            </div>
            <h3 class="text-lg font-semibold text-gray-900 mb-2">Coming Soon</h3>
            <p class="text-gray-500 text-sm max-w-sm mx-auto">
              Business list will be displayed here once the admin API is connected.
            </p>
            <p class="text-xs text-gray-400 mt-4">
              Required: GET /v1/admin/businesses
            </p>
          </div>
        </div>
        
        <!-- Quick Actions -->
        <div class="space-y-6">
          <!-- Pending Approvals - TODO -->
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100">
            <div class="p-6 border-b border-gray-100">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                  <svg class="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                  </svg>
                </div>
                <div>
                  <h2 class="font-bold text-gray-900">Pending Approvals</h2>
                  <p class="text-xs text-gray-500">Needs attention</p>
                </div>
              </div>
            </div>
            <div class="p-6 text-center">
              <p class="text-gray-500 text-sm">No pending items</p>
              <p class="text-xs text-gray-400 mt-2">TODO: Connect to API</p>
            </div>
          </div>
          
          <!-- Quick Links -->
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 class="font-bold text-gray-900 mb-4">Quick Links</h2>
            <div class="space-y-3">
              <a href="#" class="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors">
                <div class="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                  <svg class="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"/>
                  </svg>
                </div>
                <div>
                  <p class="font-medium text-gray-900">Add Business</p>
                  <p class="text-xs text-gray-500">Register new business</p>
                </div>
              </a>
              <a href="#" class="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors">
                <div class="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
                  <svg class="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
                  </svg>
                </div>
                <div>
                  <p class="font-medium text-gray-900">View Analytics</p>
                  <p class="text-xs text-gray-500">Platform metrics</p>
                </div>
              </a>
            </div>
          </div>
          
          <!-- Development Note -->
          <div class="bg-amber-50 border border-amber-200 rounded-2xl p-6">
            <div class="flex items-start gap-3">
              <svg class="w-6 h-6 text-amber-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
              </svg>
              <div>
                <h3 class="font-bold text-amber-800">Development Mode</h3>
                <p class="text-sm text-amber-700 mt-1">
                  Admin dashboard is a skeleton. Connect backend APIs to enable full functionality.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class DashboardComponent {
  // TODO: Inject AdminService and load real data
  // constructor(private adminService: AdminService) {}
  // 
  // ngOnInit() {
  //   this.adminService.getStats().subscribe(stats => {
  //     this.stats = stats;
  //   });
  // }
}
