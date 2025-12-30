/**
 * Status Badge Component
 * Beautiful business status indicator with animations
 */

import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule } from 'lucide-angular';
import { BusinessStatus, STATUS_CONFIGS } from '../../../core/models';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span [class]="badgeClasses">
      <span [class]="dotClasses"></span>
      {{ label }}
    </span>
  `,
})
export class StatusBadgeComponent {
  @Input({ required: true }) status!: BusinessStatus;
  @Input() size: 'sm' | 'md' | 'lg' = 'md';
  
  get config() {
    return STATUS_CONFIGS[this.status];
  }
  
  get label(): string {
    return this.config?.label ?? this.status;
  }
  
  get badgeClasses(): string {
    const sizeClasses: Record<string, string> = {
      sm: 'px-2 py-0.5 text-xs',
      md: 'px-3 py-1 text-xs',
      lg: 'px-4 py-1.5 text-sm',
    };
    
    const colorClasses: Record<string, string> = {
      gray: 'bg-gray-100 text-gray-700',
      yellow: 'bg-amber-100 text-amber-700',
      blue: 'bg-blue-100 text-blue-700',
      green: 'bg-emerald-100 text-emerald-700',
      red: 'bg-red-100 text-red-700',
    };
    
    const color = this.config?.color ?? 'gray';
    return `inline-flex items-center gap-1.5 font-semibold rounded-full ${sizeClasses[this.size]} ${colorClasses[color]}`;
  }
  
  get dotClasses(): string {
    const colorClasses: Record<string, string> = {
      gray: 'bg-gray-500',
      yellow: 'bg-amber-500',
      blue: 'bg-blue-500',
      green: 'bg-emerald-500 animate-pulse',
      red: 'bg-red-500',
    };
    
    const color = this.config?.color ?? 'gray';
    return `w-2 h-2 rounded-full ${colorClasses[color]}`;
  }
}
