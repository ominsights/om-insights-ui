/**
 * Sidebar Component
 * Beautiful navigation sidebar with branding
 */

import { Component, Input, Output, EventEmitter, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { MAIN_NAV_ITEMS, NavItem } from '../../core/config/app.config';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, LucideAngularModule],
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
          <!-- Animated Logo -->
          <div class="relative">
            <div class="w-12 h-12 rounded-2xl gradient-primary flex items-center justify-center shadow-lg shadow-blue-500/30 animate-pulse-glow">
              <svg class="w-7 h-7 text-white" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M2 17L12 22L22 17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M2 12L12 17L22 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <div class="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-white"></div>
          </div>
          <div>
            <h1 class="text-xl font-bold text-gradient">OmInsights</h1>
            <p class="text-xs text-gray-500 font-medium">AI Assistant Platform</p>
          </div>
        </div>
      </div>
      
      <!-- Quick Stats Banner -->
      <div class="mx-4 mb-6 p-4 rounded-2xl bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-100">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-medium text-gray-500">Active Businesses</p>
            <p class="text-2xl font-bold text-gray-900">24</p>
          </div>
          <div class="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center">
            <lucide-icon name="trending-up" [size]="24" class="text-emerald-500"></lucide-icon>
          </div>
        </div>
        <div class="mt-3 flex items-center gap-1 text-xs">
          <span class="text-emerald-600 font-semibold">+12%</span>
          <span class="text-gray-500">from last month</span>
        </div>
      </div>
      
      <!-- Navigation -->
      <nav class="flex-1 px-4 space-y-1.5 overflow-y-auto">
        <p class="px-3 mb-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Menu</p>
        
        @for (item of navItems; track item.route) {
          @if (!item.children) {
            <a
              [routerLink]="item.route"
              routerLinkActive="nav-item-active"
              [routerLinkActiveOptions]="{ exact: item.route === '/dashboard' }"
              class="nav-item group"
            >
              <div class="nav-icon-wrapper">
                <lucide-icon [name]="item.icon" [size]="20"></lucide-icon>
              </div>
              <span class="font-medium">{{ item.label }}</span>
              @if (item.badge) {
                <span class="ml-auto px-2.5 py-1 text-xs font-bold bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-full shadow-sm">
                  {{ item.badge }}
                </span>
              }
            </a>
          } @else {
            <div class="space-y-1">
              <button
                class="nav-item w-full justify-between group"
                (click)="toggleExpanded(item.route)"
              >
                <div class="flex items-center gap-3">
                  <div class="nav-icon-wrapper">
                    <lucide-icon [name]="item.icon" [size]="20"></lucide-icon>
                  </div>
                  <span class="font-medium">{{ item.label }}</span>
                </div>
                <lucide-icon 
                  name="chevron-down" 
                  [size]="16"
                  [class.rotate-180]="isExpanded(item.route)"
                  class="transition-transform duration-300 text-gray-400"
                ></lucide-icon>
              </button>
              
              @if (isExpanded(item.route)) {
                <div class="ml-12 space-y-1 animate-slide-down">
                  @for (child of item.children; track child.route) {
                    <a
                      [routerLink]="child.route"
                      routerLinkActive="text-blue-600 bg-blue-50"
                      class="flex items-center gap-2 px-4 py-2.5 text-sm text-gray-600 rounded-xl hover:bg-gray-100 transition-all duration-200"
                    >
                      <span class="w-1.5 h-1.5 rounded-full bg-gray-300"></span>
                      <span>{{ child.label }}</span>
                      @if (child.badge) {
                        <span class="ml-auto px-2 py-0.5 text-xs font-bold bg-amber-100 text-amber-700 rounded-full">
                          {{ child.badge }}
                        </span>
                      }
                    </a>
                  }
                </div>
              }
            </div>
          }
        }
      </nav>
      
      <!-- Bottom Section -->
      <div class="p-4 border-t border-gray-100">
        <!-- Upgrade Banner -->
        <div class="mb-4 p-4 rounded-2xl bg-gradient-to-br from-purple-500 to-blue-600 text-white relative overflow-hidden">
          <div class="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2"></div>
          <div class="absolute bottom-0 left-0 w-16 h-16 bg-white/10 rounded-full translate-y-1/2 -translate-x-1/2"></div>
          <div class="relative">
            <p class="font-bold text-sm">Upgrade to Pro</p>
            <p class="text-xs text-white/80 mt-1">Unlock advanced analytics & tools</p>
            <button class="mt-3 px-4 py-2 bg-white text-purple-600 text-xs font-bold rounded-lg hover:bg-white/90 transition-colors">
              Upgrade Now
            </button>
          </div>
        </div>
        
        <!-- User Profile -->
        <div class="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 cursor-pointer transition-all duration-200 group">
          <div class="avatar avatar-md">
            <span>A</span>
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-semibold text-gray-900 truncate">Admin User</p>
            <p class="text-xs text-gray-500 truncate">admin&#64;ominsights.in</p>
          </div>
          <lucide-icon name="log-out" [size]="18" class="text-gray-400 group-hover:text-red-500 transition-colors"></lucide-icon>
        </div>
      </div>
    </aside>
    
    <!-- Mobile overlay -->
    @if (isOpen) {
      <div 
        class="fixed inset-0 bg-gray-900/60 backdrop-blur-sm z-30 lg:hidden animate-fade-in"
        (click)="close.emit()"
      ></div>
    }
  `,
  styles: [`
    .nav-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem;
      font-size: 0.875rem;
      color: #4b5563;
      border-radius: 0.75rem;
      transition: all 0.2s;
    }
    
    .nav-item:hover {
      background-color: #f3f4f6;
      color: #111827;
    }
    
    .nav-item-active {
      background: linear-gradient(to right, #3b82f6, #2563eb);
      color: white;
      box-shadow: 0 10px 15px -3px rgba(59, 130, 246, 0.3);
    }
    
    .nav-item-active .nav-icon-wrapper {
      background-color: rgba(255, 255, 255, 0.2);
    }
    
    .nav-icon-wrapper {
      width: 2.25rem;
      height: 2.25rem;
      border-radius: 0.75rem;
      background-color: #f3f4f6;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }
    
    .nav-item:hover .nav-icon-wrapper {
      background-color: #e5e7eb;
    }
  `],
})
export class SidebarComponent {
  @Input() isOpen = true;
  @Output() close = new EventEmitter<void>();
  
  readonly navItems = MAIN_NAV_ITEMS;
  private readonly expandedItems = signal<Set<string>>(new Set());
  
  get sidebarClasses(): string {
    return `
      fixed lg:static inset-y-0 left-0 z-40
      w-[280px] bg-white/95 backdrop-blur-xl border-r border-gray-200/50
      flex flex-col
      transform transition-transform duration-300 ease-in-out
      lg:translate-x-0
      shadow-xl lg:shadow-none
    `;
  }
  
  isExpanded(route: string): boolean {
    return this.expandedItems().has(route);
  }
  
  toggleExpanded(route: string): void {
    this.expandedItems.update(items => {
      const newItems = new Set(items);
      if (newItems.has(route)) {
        newItems.delete(route);
      } else {
        newItems.add(route);
      }
      return newItems;
    });
  }
}
