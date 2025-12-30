/**
 * Header Component
 * Modern top navigation bar for Admin Portal
 * 
 * TODO: Future enhancements
 * - Real-time notifications from backend
 * - Global search across businesses
 * - Quick actions menu
 */

import { Component, Input, Output, EventEmitter, signal, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="sticky top-0 z-20 bg-white/80 backdrop-blur-xl border-b border-gray-200/50">
      <div class="flex items-center justify-between h-[72px] px-6">
        <!-- Left section -->
        <div class="flex items-center gap-4">
          <!-- Mobile menu button -->
          <button
            class="lg:hidden p-2.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-all duration-200"
            (click)="toggleSidebar.emit()"
          >
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"/>
            </svg>
          </button>
          
          <!-- Page Title -->
          <div>
            <h1 class="text-xl font-bold text-gray-900">Admin Dashboard</h1>
            <p class="text-sm text-gray-500">OmInsights Platform Management</p>
          </div>
        </div>
        
        <!-- Right section -->
        <div class="flex items-center gap-3">
          <!-- TODO: Notifications - needs backend API -->
          <button class="relative p-2.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-all duration-200">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
            </svg>
            <span class="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>
          </button>
          
          <!-- Divider -->
          <div class="w-px h-8 bg-gray-200"></div>
          
          <!-- User menu with dropdown -->
          <div class="relative">
            <button 
              (click)="showUserMenu.set(!showUserMenu())"
              class="flex items-center gap-3 p-2 hover:bg-gray-100 rounded-xl transition-all duration-200"
            >
              <div class="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold text-sm">
                {{ userInitials() }}
              </div>
              <div class="hidden lg:block text-left">
                <p class="text-sm font-semibold text-gray-900">{{ userName() }}</p>
                <p class="text-xs text-gray-500">{{ userRole() }}</p>
              </div>
              <svg class="w-4 h-4 text-gray-400 hidden lg:block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
              </svg>
            </button>
            
            <!-- Dropdown Menu -->
            @if (showUserMenu()) {
              <!-- Click outside overlay - rendered first so it's behind -->
              <div class="fixed inset-0" (click)="showUserMenu.set(false)"></div>
              <!-- Dropdown content - rendered after so it's on top -->
              <div class="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-[100]">
                <div class="px-4 py-3 border-b border-gray-100">
                  <p class="text-sm font-semibold text-gray-900">{{ userName() }}</p>
                  <p class="text-xs text-gray-500">{{ userEmail() }}</p>
                </div>
                
                <!-- TODO: Profile settings page -->
                <a href="#" class="flex items-center gap-3 px-4 py-2.5 text-gray-700 hover:bg-gray-50 transition-colors">
                  <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
                  </svg>
                  Profile Settings
                </a>
                
                <div class="border-t border-gray-100 mt-2 pt-2">
                  <button 
                    (click)="logout()"
                    class="flex items-center gap-3 px-4 py-2.5 text-red-600 hover:bg-red-50 transition-colors w-full text-left"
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
    </header>
  `,
})
export class HeaderComponent {
  private readonly authService = inject(AuthService);
  
  @Input() pageTitle?: string;
  @Output() toggleSidebar = new EventEmitter<void>();
  
  showUserMenu = signal(false);
  
  userName = () => this.authService.currentUser()?.name || 'Admin';
  userEmail = () => this.authService.currentUser()?.email || '';
  userRole = () => {
    const role = this.authService.currentUser()?.role;
    return role === 'super_admin' ? 'Super Admin' : 'Admin';
  };
  userInitials = () => {
    const name = this.userName();
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };
  
  logout(): void {
    this.showUserMenu.set(false);
    this.authService.logout();
  }
}
