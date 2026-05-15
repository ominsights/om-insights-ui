/**
 * Owner Layout Component
 * Layout wrapper for business owner pages
 */

import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';

import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import { DomainCatalogService } from '@core/services/domain-catalog.service';
import { ToastContainerComponent } from '@shared/components/feedback';

@Component({
  selector: 'app-owner-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ToastContainerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './owner-layout.component.html',
  styleUrls: ['./owner-layout.component.scss']
})
export class OwnerLayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly domainCatalog = inject(DomainCatalogService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);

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
  menuItems = ['settings', 'logout'];

  constructor() {
    this.domainCatalog.load().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ error: () => {} });
    this.navItems = [
      {
        path: '/my/dashboard',
        label: 'Dashboard',
        exact: true,
        safeIcon: this.sanitizer.bypassSecurityTrustHtml('<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg>')
      },
      {
        path: '/my/chat',
        label: 'Ask AI',
        exact: true,
        safeIcon: this.sanitizer.bypassSecurityTrustHtml('<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>')
      },
      {
        path: '/my/business',
        label: 'My Business',
        exact: false,
        safeIcon: this.sanitizer.bypassSecurityTrustHtml('<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>')
      },
      {
        path: '/my/settings',
        label: 'Settings',
        exact: true,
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
        this.router.navigate(['/my/settings']);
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
