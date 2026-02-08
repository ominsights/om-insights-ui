/**
 * Owner Layout Component
 * Layout wrapper for business owner pages
 */

import { Component, inject, signal, computed, ElementRef, ViewChild, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-owner-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './owner-layout.component.html',
  styleUrl: './owner-layout.component.scss'
})
export class OwnerLayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly sanitizer = inject(DomSanitizer);

  showUserMenu = signal(false);
  focusedMenuIndex = signal(-1);

  userName = computed(() => this.authService.currentUser()?.name || 'User');
  userEmail = computed(() => this.authService.currentUser()?.email || '');
  userInitials = computed(() => {
    const name = this.userName();
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  });

  navItems: { path: string; label: string; exact: boolean; safeIcon: SafeHtml }[];
  
  // Menu items for keyboard navigation
  menuItems = ['settings', 'help', 'logout'];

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

  toggleUserMenu(): void {
    const isOpen = !this.showUserMenu();
    this.showUserMenu.set(isOpen);
    if (isOpen) {
      this.focusedMenuIndex.set(0);
    } else {
      this.focusedMenuIndex.set(-1);
    }
  }

  closeUserMenu(): void {
    this.showUserMenu.set(false);
    this.focusedMenuIndex.set(-1);
  }

  onMenuKeydown(event: KeyboardEvent): void {
    if (!this.showUserMenu()) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
        event.preventDefault();
        this.toggleUserMenu();
      }
      return;
    }

    const currentIndex = this.focusedMenuIndex();
    const itemCount = this.menuItems.length;

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.focusedMenuIndex.set((currentIndex + 1) % itemCount);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.focusedMenuIndex.set(currentIndex <= 0 ? itemCount - 1 : currentIndex - 1);
        break;
      case 'Escape':
        event.preventDefault();
        this.closeUserMenu();
        break;
      case 'Tab':
        this.closeUserMenu();
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        this.activateMenuItem(currentIndex);
        break;
      case 'Home':
        event.preventDefault();
        this.focusedMenuIndex.set(0);
        break;
      case 'End':
        event.preventDefault();
        this.focusedMenuIndex.set(itemCount - 1);
        break;
    }
  }

  activateMenuItem(index: number): void {
    switch (this.menuItems[index]) {
      case 'settings':
        this.closeUserMenu();
        // Navigation handled by routerLink
        break;
      case 'help':
        this.closeUserMenu();
        // Help action - could open help modal or navigate
        break;
      case 'logout':
        this.logout();
        break;
    }
  }

  logout(): void {
    this.showUserMenu.set(false);
    this.authService.logout();
  }
}
