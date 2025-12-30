/**
 * Owner Business Component
 * View and edit business details
 */

import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { BusinessService } from '../../../core/services/business.service';
import { Business, BusinessStatus, STATUS_CONFIGS } from '../../../core/models/business.model';

@Component({
  selector: 'app-owner-business',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      @if (!hasBusiness()) {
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
                DM
              </div>
              <div class="text-white">
                <h2 class="text-2xl font-bold">Drunken Monkey</h2>
                <p class="text-white/80">Cafe / Coffee Shop</p>
                <div class="flex items-center gap-2 mt-2">
                  <span class="px-3 py-1 rounded-full bg-green-500/20 text-green-100 text-sm font-medium">
                    ● Live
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
                    <p class="text-gray-900">Road No. 12, Banjara Hills</p>
                    <p class="text-gray-500 text-sm">Hyderabad, Telangana</p>
                  </div>
                </div>
              </div>
            </div>
            
            <div>
              <h3 class="font-semibold text-gray-900 mb-4">Contact</h3>
              <div class="space-y-3">
                <div class="flex items-center gap-3">
                  <svg class="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  <span class="text-gray-900">+91 98765 43210</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Quick Stats -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          @for (stat of quickStats; track stat.label) {
            <div class="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
              <p class="text-sm text-gray-500">{{ stat.label }}</p>
              <p class="text-2xl font-bold text-gray-900 mt-1">{{ stat.value }}</p>
            </div>
          }
        </div>
      }
    </div>
  `
})
export class OwnerBusinessComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly businessService = inject(BusinessService);
  
  business = signal<Business | null>(null);
  isLoading = signal(true);
  
  hasBusiness = computed(() => !!this.business());
  
  businessInitials = computed(() => {
    const name = this.business()?.business_name || '';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'BZ';
  });
  
  statusConfig = computed(() => {
    const status = this.business()?.status || BusinessStatus.DRAFT;
    return STATUS_CONFIGS[status];
  });
  
  quickStats = [
    { label: 'Menu Items', value: '45' },
    { label: 'FAQs', value: '12' },
    { label: 'Promotions', value: '3' },
    { label: 'Tools Enabled', value: '7' }
  ];
  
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
}
