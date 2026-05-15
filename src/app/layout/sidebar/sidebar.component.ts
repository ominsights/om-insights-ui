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

import { RouterModule } from '@angular/router';
import { AuthService } from '@core/services/auth.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.scss']
})
export class SidebarComponent {
  private readonly authService = inject(AuthService);
  
  @Input() isOpen = true;
  @Output() close = new EventEmitter<void>();
  
  get sidebarClasses(): string {
    return `
      fixed lg:static inset-y-0 left-0 z-50 lg:z-auto
      w-[var(--admin-sidebar-width)] bg-white border-r border-gray-200
      flex flex-col
      transform transition-transform duration-300 ease-in-out
      lg:translate-x-0
      shadow-xl lg:shadow-none
      pl-[env(safe-area-inset-left)]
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
