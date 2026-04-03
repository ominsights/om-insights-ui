/**
 * Analytics Component
 * Placeholder for analytics dashboard
 */

import { Component, ChangeDetectionStrategy } from '@angular/core';

import { CardComponent, EmptyStateComponent } from '@shared/components';

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [CardComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analytics.component.html',
  styleUrls: ['./analytics.component.scss']
})
export class AnalyticsComponent {}
