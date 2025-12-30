/**
 * Tools Component
 * Placeholder for tools management
 */

import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardComponent, EmptyStateComponent } from '../../shared/components';

@Component({
  selector: 'app-tools',
  standalone: true,
  imports: [CommonModule, CardComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Tools</h1>
        <p class="page-subtitle">Manage AI tools and configurations</p>
      </div>
      
      <app-card>
        <app-empty-state
          icon="wrench"
          title="Coming Soon"
          description="Tool management features are under development"
        ></app-empty-state>
      </app-card>
    </div>
  `,
})
export class ToolsComponent {}
