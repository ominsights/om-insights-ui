/**
 * Header Component
 * Modern top navigation bar
 */

import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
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
            <lucide-icon name="menu" [size]="24"></lucide-icon>
          </button>
          
          <!-- Search Bar -->
          <div class="hidden md:flex items-center">
            <div class="relative">
              <lucide-icon 
                name="search" 
                [size]="18" 
                class="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
              ></lucide-icon>
              <input 
                type="text" 
                placeholder="Search businesses, tools..."
                class="w-80 pl-11 pr-4 py-2.5 bg-gray-100 border-0 rounded-xl text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:bg-white transition-all duration-200"
              />
              <div class="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-xs text-gray-400">
                <kbd class="px-1.5 py-0.5 bg-white rounded border border-gray-200 font-mono">⌘</kbd>
                <kbd class="px-1.5 py-0.5 bg-white rounded border border-gray-200 font-mono">K</kbd>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Right section -->
        <div class="flex items-center gap-2">
          <!-- Quick Actions -->
          <button class="hidden sm:flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-500 to-blue-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40 hover:-translate-y-0.5 transition-all duration-200">
            <lucide-icon name="plus" [size]="18"></lucide-icon>
            <span>New Business</span>
          </button>
          
          <!-- Divider -->
          <div class="w-px h-8 bg-gray-200 mx-2 hidden sm:block"></div>
          
          <!-- Search (mobile) -->
          <button class="md:hidden p-2.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-all duration-200">
            <lucide-icon name="search" [size]="20"></lucide-icon>
          </button>
          
          <!-- Notifications -->
          <button class="relative p-2.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-all duration-200">
            <lucide-icon name="bell" [size]="20"></lucide-icon>
            @if (notificationCount > 0) {
              <span class="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white animate-pulse"></span>
            }
          </button>
          
          <!-- Messages -->
          <button class="relative p-2.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-all duration-200">
            <lucide-icon name="message-square" [size]="20"></lucide-icon>
            <span class="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white"></span>
          </button>
          
          <!-- Help -->
          <button class="p-2.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-all duration-200">
            <lucide-icon name="help-circle" [size]="20"></lucide-icon>
          </button>
          
          <!-- Divider -->
          <div class="w-px h-8 bg-gray-200 mx-2"></div>
          
          <!-- User menu -->
          <button class="flex items-center gap-3 p-1.5 hover:bg-gray-100 rounded-xl transition-all duration-200">
            <div class="avatar avatar-sm">
              <span>A</span>
            </div>
            <div class="hidden lg:block text-left">
              <p class="text-sm font-semibold text-gray-900">Admin</p>
              <p class="text-xs text-gray-500">Super Admin</p>
            </div>
            <lucide-icon name="chevron-down" [size]="16" class="text-gray-400 hidden lg:block"></lucide-icon>
          </button>
        </div>
      </div>
    </header>
  `,
})
export class HeaderComponent {
  @Input() pageTitle?: string;
  @Input() notificationCount = 3;
  
  @Output() toggleSidebar = new EventEmitter<void>();
}
