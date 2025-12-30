/**
 * Owner Layout Component
 * Layout wrapper for business owner pages
 */

import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-owner-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="min-h-screen bg-gray-50">
      <!-- Top Navigation -->
      <nav class="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 shadow-sm">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex items-center justify-between h-16">
            <!-- Logo -->
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center">
                <span class="text-white font-bold text-xl">O</span>
              </div>
              <span class="text-xl font-bold text-gray-900">OmInsights</span>
            </div>
            
            <!-- Navigation Links -->
            <div class="hidden md:flex items-center gap-1">
              @for (item of navItems; track item.path) {
                <a 
                  [routerLink]="item.path"
                  routerLinkActive="bg-blue-50 text-blue-700"
                  [routerLinkActiveOptions]="{ exact: item.exact }"
                  class="flex items-center gap-2 px-4 py-2 rounded-lg text-gray-600 hover:bg-gray-100 font-medium transition-colors"
                >
                  <span [innerHTML]="item.safeIcon"></span>
                  {{ item.label }}
                </a>
              }
            </div>
            
            <!-- User Menu -->
            <div class="flex items-center gap-4">
              <!-- Notifications -->
              <button class="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
                </svg>
                <span class="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
              </button>
              
              <!-- User Dropdown -->
              <div class="relative">
                <button 
                  (click)="showUserMenu.set(!showUserMenu())"
                  class="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div class="w-9 h-9 rounded-full gradient-primary flex items-center justify-center text-white font-semibold text-sm">
                    {{ userInitials() }}
                  </div>
                  <div class="hidden sm:block text-left">
                    <p class="text-sm font-semibold text-gray-900">{{ userName() }}</p>
                    <p class="text-xs text-gray-500">Business Owner</p>
                  </div>
                  <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
                  </svg>
                </button>
                
                <!-- Dropdown Menu -->
                @if (showUserMenu()) {
                  <div class="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-100 py-2 animate-scale-in">
                    <div class="px-4 py-3 border-b border-gray-100">
                      <p class="text-sm font-semibold text-gray-900">{{ userName() }}</p>
                      <p class="text-xs text-gray-500">{{ userEmail() }}</p>
                    </div>
                    <a routerLink="/my/settings" class="flex items-center gap-3 px-4 py-2.5 text-gray-700 hover:bg-gray-50 transition-colors">
                      <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                      </svg>
                      Account Settings
                    </a>
                    <a href="#" class="flex items-center gap-3 px-4 py-2.5 text-gray-700 hover:bg-gray-50 transition-colors">
                      <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
                      </svg>
                      Help & Support
                    </a>
                    <div class="border-t border-gray-100 mt-2 pt-2">
                      <button 
                        (click)="logout()"
                        class="flex items-center gap-3 px-4 py-2.5 text-red-600 hover:bg-red-50 transition-colors w-full"
                      >
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
                        </svg>
                        Sign Out
                      </button>
                    </div>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>
      </nav>
      
      <!-- Mobile Navigation -->
      <div class="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 md:hidden">
        <div class="flex items-center justify-around py-2">
          @for (item of navItems; track item.path) {
            <a 
              [routerLink]="item.path"
              routerLinkActive="text-blue-600"
              [routerLinkActiveOptions]="{ exact: item.exact }"
              class="flex flex-col items-center gap-1 px-3 py-2 text-gray-500"
            >
              <span [innerHTML]="item.safeIcon"></span>
              <span class="text-xs font-medium">{{ item.label }}</span>
            </a>
          }
        </div>
      </div>
      
      <!-- Main Content -->
      <main class="pt-16 pb-20 md:pb-0">
        <router-outlet></router-outlet>
      </main>
    </div>
    
    <!-- Click outside to close menu -->
    @if (showUserMenu()) {
      <div class="fixed inset-0 z-40" (click)="showUserMenu.set(false)"></div>
    }
  `,
  styles: [`
    :host {
      display: block;
    }
  `]
})
export class OwnerLayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly sanitizer = inject(DomSanitizer);
  
  showUserMenu = signal(false);
  
  userName = computed(() => this.authService.currentUser()?.name || 'User');
  userEmail = computed(() => this.authService.currentUser()?.email || '');
  userInitials = computed(() => {
    const name = this.userName();
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  });
  
  navItems: { path: string; label: string; exact: boolean; safeIcon: SafeHtml }[];
  
  constructor() {
    this.navItems = [
      {
        path: '/my/dashboard',
        label: 'Dashboard',
        exact: true,
        safeIcon: this.sanitizer.bypassSecurityTrustHtml('<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg>')
      },
      {
        path: '/my/business',
        label: 'My Business',
        exact: false,
        safeIcon: this.sanitizer.bypassSecurityTrustHtml('<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>')
      },
      {
        path: '/my/analytics',
        label: 'Analytics',
        exact: false,
        safeIcon: this.sanitizer.bypassSecurityTrustHtml('<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>')
      },
      {
        path: '/my/settings',
        label: 'Settings',
        exact: false,
        safeIcon: this.sanitizer.bypassSecurityTrustHtml('<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>')
      }
    ];
  }
  
  logout(): void {
    this.showUserMenu.set(false);
    this.authService.logout();
  }
}
