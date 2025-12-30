/**
 * Settings Component
 * Placeholder for settings page
 */

import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardComponent, EmptyStateComponent } from '../../shared/components';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, CardComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Settings</h1>
        <p class="page-subtitle">Configure your account and preferences</p>
      </div>
      
      <app-card>
        <app-empty-state
          icon="settings"
          title="Coming Soon"
          description="Settings features are under development"
        ></app-empty-state>
      </app-card>
    </div>
  `,
})
export class SettingsComponent {}
