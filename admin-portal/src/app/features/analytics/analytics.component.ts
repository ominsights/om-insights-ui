/**
 * Analytics Component
 * Placeholder for analytics dashboard
 */

import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardComponent, EmptyStateComponent } from '../../shared/components';

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [CommonModule, CardComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Analytics</h1>
        <p class="page-subtitle">View platform metrics and insights</p>
      </div>
      
      <app-card>
        <app-empty-state
          icon="chart-bar"
          title="Coming Soon"
          description="Analytics features are under development"
        ></app-empty-state>
      </app-card>
    </div>
  `,
})
export class AnalyticsComponent {}
