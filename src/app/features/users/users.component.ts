/**
 * Admin users placeholder/view. It belongs to the internal admin route surface,
 * not the owner product shell, and is reserved for platform user management.
 */
import { ChangeDetectionStrategy, Component } from '@angular/core';

import { CardComponent, EmptyStateComponent } from '@shared/components';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CardComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Users</h1>
        <p class="page-subtitle">Manage platform users, roles, and access reviews</p>
      </div>

      <app-card>
        <app-empty-state
          icon="users"
          title="User Management Planned"
          description="User administration will appear here when the admin user API is available."
        ></app-empty-state>
      </app-card>
    </div>
  `,
})
export class UsersComponent {}
