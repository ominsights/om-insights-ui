/**
 * Business List Component
 * Modern business listing with filters and beautiful table
 */

import { Component, inject, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { BusinessStore } from '../../../core/store';
import { BusinessStatus, BusinessListParams } from '../../../core/models';
import { BUSINESS_CATEGORIES, INDIAN_CITIES } from '../../../core/config/app.config';
import { getGradientForName, getInitials } from '../../../core/utils/avatar.util';
import {
  CardComponent, ButtonComponent, InputComponent, SelectComponent,
  StatusBadgeComponent, SpinnerComponent, EmptyStateComponent, BadgeComponent
} from '../../../shared/components';

@Component({
  selector: 'app-business-list',
  standalone: true,
  imports: [
    CommonModule, RouterModule, FormsModule, LucideAngularModule,
    CardComponent, ButtonComponent, InputComponent, SelectComponent,
    StatusBadgeComponent, SpinnerComponent, EmptyStateComponent, BadgeComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-container relative">
      <!-- Background decoration -->
      <div class="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-blue-100 to-purple-100 rounded-full blur-3xl opacity-30 -z-10"></div>
      
      <!-- Page Header -->
      <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 mb-8 animate-slide-up">
        <div>
          <div class="flex items-center gap-3 mb-2">
            <div class="p-3 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl shadow-lg shadow-blue-500/30">
              <lucide-icon name="building-2" [size]="28" class="text-white"></lucide-icon>
            </div>
            <div>
              <h1 class="text-3xl font-bold text-gray-900">Businesses</h1>
              <p class="text-gray-500">Manage all registered businesses</p>
            </div>
          </div>
        </div>
        <a routerLink="/register" class="btn-primary btn-lg shadow-xl shadow-blue-500/30 hover:shadow-2xl hover:shadow-blue-500/40 hover:-translate-y-1 transition-all duration-300">
          <lucide-icon name="plus" [size]="20"></lucide-icon>
          Register Business
        </a>
      </div>
      
      <!-- Stats Row -->
      <div class="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        <button (click)="filterByStatus('')" [class]="!selectedStatus ? 'ring-2 ring-blue-500' : ''" class="glass-card p-4 text-left hover:shadow-lg transition-all duration-300 group">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-2xl font-bold text-gray-900">{{ store.totalCount() || 0 }}</p>
              <p class="text-sm text-gray-500">All</p>
            </div>
            <div class="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center group-hover:bg-gray-200 transition-colors">
              <lucide-icon name="layers" [size]="20" class="text-gray-600"></lucide-icon>
            </div>
          </div>
        </button>
        <button (click)="filterByStatus('live')" [class]="selectedStatus === 'live' ? 'ring-2 ring-emerald-500' : ''" class="glass-card p-4 text-left hover:shadow-lg transition-all duration-300 group">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-2xl font-bold text-emerald-600">{{ store.businessesByStatus().live.length || 0 }}</p>
              <p class="text-sm text-gray-500">Live</p>
            </div>
            <div class="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
              <lucide-icon name="check-circle" [size]="20" class="text-emerald-600"></lucide-icon>
            </div>
          </div>
        </button>
        <button (click)="filterByStatus('pending')" [class]="selectedStatus === 'pending' ? 'ring-2 ring-amber-500' : ''" class="glass-card p-4 text-left hover:shadow-lg transition-all duration-300 group">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-2xl font-bold text-amber-600">{{ store.businessesByStatus().pending.length || 0 }}</p>
              <p class="text-sm text-gray-500">Pending</p>
            </div>
            <div class="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
              <lucide-icon name="clock" [size]="20" class="text-amber-600"></lucide-icon>
            </div>
          </div>
        </button>
        <button (click)="filterByStatus('verified')" [class]="selectedStatus === 'verified' ? 'ring-2 ring-blue-500' : ''" class="glass-card p-4 text-left hover:shadow-lg transition-all duration-300 group">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-2xl font-bold text-blue-600">{{ store.businessesByStatus().verified.length || 0 }}</p>
              <p class="text-sm text-gray-500">Verified</p>
            </div>
            <div class="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
              <lucide-icon name="shield-check" [size]="20" class="text-blue-600"></lucide-icon>
            </div>
          </div>
        </button>
        <button (click)="filterByStatus('draft')" [class]="selectedStatus === 'draft' ? 'ring-2 ring-gray-500' : ''" class="glass-card p-4 text-left hover:shadow-lg transition-all duration-300 group">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-2xl font-bold text-gray-600">{{ store.businessesByStatus().draft.length || 0 }}</p>
              <p class="text-sm text-gray-500">Draft</p>
            </div>
            <div class="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center">
              <lucide-icon name="file-edit" [size]="20" class="text-gray-600"></lucide-icon>
            </div>
          </div>
        </button>
      </div>
      
      <!-- Filters -->
      <div class="glass-card p-5 mb-6">
        <div class="flex flex-col lg:flex-row gap-4">
          <div class="flex-1 relative">
            <lucide-icon name="search" [size]="20" class="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></lucide-icon>
            <input type="text" placeholder="Search businesses by name, ID, or location..." [(ngModel)]="searchQuery" (ngModelChange)="onSearch($event)"
              class="w-full pl-12 pr-4 py-3.5 bg-gray-50 border-2 border-transparent rounded-xl text-base focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 transition-all duration-200"/>
          </div>
          <div class="flex gap-3">
            <select [(ngModel)]="selectedCity" (ngModelChange)="onFilterChange()" class="px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl text-sm font-medium focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 transition-all duration-200 min-w-[140px]">
              <option value="">All Cities</option>
              @for (city of INDIAN_CITIES; track city) {
                <option [value]="city">{{ city }}</option>
              }
            </select>
            @if (hasActiveFilters()) {
              <button (click)="clearFilters()" class="btn-ghost px-4 py-3 text-red-600 hover:bg-red-50">
                <lucide-icon name="x" [size]="18"></lucide-icon> Clear
              </button>
            }
          </div>
        </div>
      </div>

      <!-- Results -->
      <div class="flex items-center justify-between mb-4">
        <p class="text-sm text-gray-500">Showing <span class="font-semibold text-gray-900">{{ store.businesses().length }}</span> of <span class="font-semibold text-gray-900">{{ store.totalCount() }}</span> businesses</p>
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-500">Per page:</span>
          <select [ngModel]="store.pageSize()" (ngModelChange)="onPageSizeChange($event)" class="text-sm border-2 border-gray-200 rounded-lg px-3 py-1.5 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20">
            <option [value]="10">10</option>
            <option [value]="25">25</option>
            <option [value]="50">50</option>
          </select>
        </div>
      </div>
      
      <!-- Business List -->
      @if (store.isLoadingList()) {
        <div class="glass-card p-20 flex items-center justify-center">
          <div class="text-center">
            <div class="w-16 h-16 mx-auto mb-4 rounded-2xl bg-blue-100 flex items-center justify-center animate-pulse">
              <lucide-icon name="loader-2" [size]="32" class="text-blue-600 animate-spin"></lucide-icon>
            </div>
            <p class="text-gray-500 font-medium">Loading businesses...</p>
          </div>
        </div>
      } @else if (store.businesses().length === 0) {
        <div class="glass-card p-16 text-center">
          <div class="w-24 h-24 mx-auto mb-6 rounded-3xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
            <lucide-icon name="building-2" [size]="48" class="text-gray-400"></lucide-icon>
          </div>
          <h3 class="text-xl font-bold text-gray-900 mb-2">No businesses found</h3>
          <p class="text-gray-500 mb-6 max-w-md mx-auto">
            @if (hasActiveFilters()) { Try adjusting your filters to find what you're looking for }
            @else { Get started by registering your first business }
          </p>
          @if (hasActiveFilters()) {
            <button (click)="clearFilters()" class="btn-secondary btn-md"><lucide-icon name="x" [size]="18"></lucide-icon> Clear Filters</button>
          } @else {
            <a routerLink="/register" class="btn-primary btn-md"><lucide-icon name="plus" [size]="18"></lucide-icon> Register Business</a>
          }
        </div>
      } @else {
        <!-- Card Grid View -->
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          @for (business of store.businesses(); track business.business_id; let i = $index) {
            <a [routerLink]="['/businesses', business.business_id]" class="glass-card p-5 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group animate-scale-in" [style.animation-delay]="(i * 0.05) + 's'">
              <div class="flex items-start justify-between mb-4">
                <div class="flex items-center gap-3">
                  <div [class]="'w-14 h-14 rounded-2xl bg-gradient-to-br ' + getBusinessGradient(business.business_name) + ' flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-blue-500/30 group-hover:scale-110 transition-transform duration-300'">
                    {{ getBusinessInitials(business.business_name) }}
                  </div>
                  <div class="min-w-0">
                    <h3 class="font-bold text-gray-900 truncate group-hover:text-blue-600 transition-colors">{{ business.business_name }}</h3>
                    <p class="text-xs text-gray-400 truncate">{{ business.business_id }}</p>
                  </div>
                </div>
                <app-status-badge [status]="business.status"></app-status-badge>
              </div>
              
              <div class="space-y-2 mb-4">
                <div class="flex items-center gap-2 text-sm text-gray-500">
                  <lucide-icon name="tag" [size]="14" class="text-gray-400"></lucide-icon>
                  <span>{{ getCategoryLabel(business.category) }}</span>
                </div>
                <div class="flex items-center gap-2 text-sm text-gray-500">
                  <lucide-icon name="map-pin" [size]="14" class="text-gray-400"></lucide-icon>
                  <span>{{ business.location.city }}, {{ business.location.area }}</span>
                </div>
                <div class="flex items-center gap-2 text-sm text-gray-500">
                  <lucide-icon name="calendar" [size]="14" class="text-gray-400"></lucide-icon>
                  <span>{{ formatDate(business.created_at) }}</span>
                </div>
              </div>
              
              <div class="flex items-center justify-between pt-4 border-t border-gray-100">
                <div class="flex items-center gap-2">
                  @if (business.whatsapp_verified) {
                    <span class="inline-flex items-center gap-1 px-2 py-1 bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg">
                      <lucide-icon name="check-circle" [size]="12"></lucide-icon> Verified
                    </span>
                  }
                  <span class="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-600 text-xs font-semibold rounded-lg capitalize">{{ business.plan }}</span>
                </div>
                <lucide-icon name="chevron-right" [size]="20" class="text-gray-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all duration-200"></lucide-icon>
              </div>
            </a>
          }
        </div>

        <!-- Pagination -->
        @if (store.totalPages() > 1) {
          <div class="flex items-center justify-between mt-8 pt-6 border-t border-gray-100">
            <p class="text-sm text-gray-500">Page <span class="font-semibold">{{ store.currentPage() }}</span> of <span class="font-semibold">{{ store.totalPages() }}</span></p>
            <div class="flex items-center gap-2">
              <button [disabled]="!store.hasPreviousPage()" (click)="onPreviousPage()" class="btn-secondary btn-sm">
                <lucide-icon name="chevron-left" [size]="16"></lucide-icon> Previous
              </button>
              <div class="hidden sm:flex items-center gap-1">
                @for (page of visiblePages(); track page) {
                  @if (page === '...') {
                    <span class="px-2 text-gray-400">...</span>
                  } @else {
                    <button [class]="page === store.currentPage() ? 'px-4 py-2 text-sm font-bold bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-xl shadow-lg' : 'px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-xl'" (click)="onGoToPage(+page)">{{ page }}</button>
                  }
                }
              </div>
              <button [disabled]="!store.hasNextPage()" (click)="onNextPage()" class="btn-secondary btn-sm">
                Next <lucide-icon name="chevron-right" [size]="16"></lucide-icon>
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class BusinessListComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly store = inject(BusinessStore);
  readonly INDIAN_CITIES = INDIAN_CITIES;
  
  searchQuery = '';
  selectedStatus = '';
  selectedCity = '';
  private searchTimeout?: ReturnType<typeof setTimeout>;
  
  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      if (params['status']) this.selectedStatus = params['status'];
      this.loadBusinesses();
    });
  }
  
  loadBusinesses(): void {
    const params: BusinessListParams = { page: 1, page_size: this.store.pageSize() };
    if (this.searchQuery) params.search = this.searchQuery;
    if (this.selectedStatus) params.status = this.selectedStatus as BusinessStatus;
    if (this.selectedCity) params.city = this.selectedCity;
    this.store.loadBusinesses(params);
  }
  
  filterByStatus(status: string): void {
    this.selectedStatus = status;
    this.loadBusinesses();
  }
  
  onSearch(query: string): void {
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(() => this.loadBusinesses(), 300);
  }
  
  onFilterChange(): void { this.loadBusinesses(); }
  hasActiveFilters(): boolean { return !!(this.searchQuery || this.selectedStatus || this.selectedCity); }
  clearFilters(): void { this.searchQuery = ''; this.selectedStatus = ''; this.selectedCity = ''; this.loadBusinesses(); }
  onPageSizeChange(size: number): void { this.store.setPageSize(size); }
  onPreviousPage(): void { this.store.goToPage(this.store.currentPage() - 1); }
  onNextPage(): void { this.store.goToPage(this.store.currentPage() + 1); }
  onGoToPage(page: number): void { this.store.goToPage(page); }
  
  visiblePages(): (number | string)[] {
    const total = this.store.totalPages();
    const current = this.store.currentPage();
    const pages: (number | string)[] = [];
    if (total <= 7) { for (let i = 1; i <= total; i++) pages.push(i); }
    else {
      pages.push(1);
      if (current > 3) pages.push('...');
      const start = Math.max(2, current - 1);
      const end = Math.min(total - 1, current + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (current < total - 2) pages.push('...');
      pages.push(total);
    }
    return pages;
  }
  
  getCategoryLabel(category: string | undefined): string {
    if (!category) return 'Unknown';
    return BUSINESS_CATEGORIES.find(c => c.value === category)?.label ?? category;
  }
  
  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  
  getBusinessGradient(name: string): string {
    return getGradientForName(name);
  }
  
  getBusinessInitials(name: string): string {
    return getInitials(name);
  }
}
