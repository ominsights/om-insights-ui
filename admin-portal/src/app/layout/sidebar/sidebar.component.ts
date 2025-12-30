/**
 * Sidebar Component
 * Admin navigation sidebar
 * 
 * TODO: Future enhancements
 * - Real stats from backend API (GET /v1/admin/businesses/stats)
 * - Dynamic menu based on user permissions
 * - Collapsible sidebar state persistence
 */

import { Component, Input, Output, EventEmitter, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside 
      [class]="sidebarClasses"
      [class.translate-x-0]="isOpen"
      [class.-translate-x-full]="!isOpen"
    >
      <!-- Logo & Brand -->
      <div class="px-6 py-6">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg">
            <span class="text-white font-bold text-2xl">O</span>
          </div>
          <div>
            <h1 class="text-xl font-bold text-gray-900">OmInsights</h1>
            <p class="text-xs text-gray-500 font-medium">Admin Portal</p>
          </div>
        </div>
      </div>
      
      <!-- TODO: Stats Banner - needs real API data -->
      <div class="mx-4 mb-6 p-4 rounded-2xl bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-100">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-medium text-gray-500">Active Businesses</p>
            <p class="text-2xl font-bold text-gray-900">--</p>
          </div>
          <div class="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center">
            <svg class="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
            </svg>
          </div>
        </div>
        <p class="text-xs text-gray-400 mt-2">Stats coming soon</p>
      </div>
      
      <!-- Navigation -->
      <nav class="flex-1 px-4 space-y-1 overflow-y-auto">
        <p class="px-3 mb-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Menu</p>
        
        <!-- Dashboard -->
        <a
          routerLink="/admin/dashboard"
          routerLinkActive="bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg"
          [routerLinkActiveOptions]="{ exact: true }"
          class="flex items-center gap-3 px-4 py-3 text-gray-600 rounded-xl hover:bg-gray-100 transition-all duration-200"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/>
          </svg>
          <span class="font-medium">Dashboard</span>
        </a>
        
        <!-- Businesses - TODO: needs real data -->
        <a
          routerLink="/admin/businesses"
          routerLinkActive="bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg"
          class="flex items-center gap-3 px-4 py-3 text-gray-600 rounded-xl hover:bg-gray-100 transition-all duration-200"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
          </svg>
          <span class="font-medium">Businesses</span>
          <span class="ml-auto px-2 py-0.5 text-xs font-bold bg-amber-100 text-amber-700 rounded-full">TODO</span>
        </a>
        
        <!-- Users - TODO: needs API -->
        <a
          routerLink="/admin/users"
          routerLinkActive="bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg"
          class="flex items-center gap-3 px-4 py-3 text-gray-600 rounded-xl hover:bg-gray-100 transition-all duration-200"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/>
          </svg>
          <span class="font-medium">Users</span>
          <span class="ml-auto px-2 py-0.5 text-xs font-bold bg-amber-100 text-amber-700 rounded-full">TODO</span>
        </a>
        
        <!-- Analytics - TODO: needs API -->
        <a
          routerLink="/admin/analytics"
          routerLinkActive="bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg"
          class="flex items-center gap-3 px-4 py-3 text-gray-600 rounded-xl hover:bg-gray-100 transition-all duration-200"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
          </svg>
          <span class="font-medium">Analytics</span>
          <span class="ml-auto px-2 py-0.5 text-xs font-bold bg-amber-100 text-amber-700 rounded-full">TODO</span>
        </a>
        
        <!-- Settings - TODO: needs API -->
        <a
          routerLink="/admin/settings"
          routerLinkActive="bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg"
          class="flex items-center gap-3 px-4 py-3 text-gray-600 rounded-xl hover:bg-gray-100 transition-all duration-200"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
          </svg>
          <span class="font-medium">Settings</span>
          <span class="ml-auto px-2 py-0.5 text-xs font-bold bg-amber-100 text-amber-700 rounded-full">TODO</span>
        </a>
      </nav>
      
      <!-- Bottom Section -->
      <div class="p-4 border-t border-gray-100">
        <!-- User Profile & Sign Out -->
        <button
          (click)="logout()"
          class="flex items-center gap-3 w-full p-3 rounded-xl hover:bg-red-50 cursor-pointer transition-all duration-200 group"
        >
          <div class="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold text-sm">
            {{ userInitials() }}
          </div>
          <div class="flex-1 min-w-0 text-left">
            <p class="text-sm font-semibold text-gray-900 truncate">{{ userName() }}</p>
            <p class="text-xs text-gray-500 truncate">{{ userEmail() }}</p>
          </div>
          <svg class="w-5 h-5 text-gray-400 group-hover:text-red-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
          </svg>
        </button>
      </div>
    </aside>
    
    <!-- Mobile overlay -->
    @if (isOpen) {
      <div 
        class="fixed inset-0 bg-gray-900/60 backdrop-blur-sm z-30 lg:hidden"
        (click)="close.emit()"
      ></div>
    }
  `,
})
export class SidebarComponent {
  private readonly authService = inject(AuthService);
  
  @Input() isOpen = true;
  @Output() close = new EventEmitter<void>();
  
  get sidebarClasses(): string {
    return `
      fixed lg:static inset-y-0 left-0 z-40
      w-[280px] bg-white border-r border-gray-200
      flex flex-col
      transform transition-transform duration-300 ease-in-out
      lg:translate-x-0
      shadow-xl lg:shadow-none
    `;
  }
  
  userName = () => this.authService.currentUser()?.name || 'Admin';
  userEmail = () => this.authService.currentUser()?.email || '';
  userInitials = () => {
    const name = this.userName();
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };
  
  logout(): void {
    this.authService.logout();
  }
}
