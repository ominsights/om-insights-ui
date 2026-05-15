/**
 * Settings Component
 * Placeholder for settings page
 */

import { Component, ChangeDetectionStrategy } from '@angular/core';

import { CardComponent, EmptyStateComponent } from '@shared/components';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CardComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.component.html',
  styleUrls: ['./settings.component.scss']
})
export class SettingsComponent {}
