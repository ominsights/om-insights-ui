/**
 * Header Component
 * Modern top navigation bar for Admin Portal
 * 
 * TODO: Future enhancements
 * - Real-time notifications from backend
 * - Global search across businesses
 * - Quick actions menu
 */

import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';

import { RouterLink } from '@angular/router';
import { AuthService } from '@core/services/auth.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss']
})
export class HeaderComponent {
  private readonly authService = inject(AuthService);
  
  readonly pageTitle = input<string | undefined>();
  readonly toggleSidebar = output<void>();
  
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
