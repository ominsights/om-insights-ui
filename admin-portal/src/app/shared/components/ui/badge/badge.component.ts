/**
 * Badge Component
 * Modern status indicators and labels
 */

import { Component, input, ChangeDetectionStrategy } from '@angular/core';

import { LucideAngularModule } from 'lucide-angular';

export type BadgeVariant = 'primary' | 'success' | 'warning' | 'danger' | 'gray' | 'blue' | 'purple';
export type BadgeSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'app-badge',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span [class]="badgeClasses">
      @if (dot()) {
        <span [class]="dotClasses"></span>
      }
      @if (icon()) {
        <lucide-icon [name]="icon()!" [size]="iconSize"></lucide-icon>
      }
      <ng-content></ng-content>
    </span>
  `,
})
export class BadgeComponent {
  readonly variant = input<BadgeVariant>('gray');
  readonly size = input<BadgeSize>('md');
  readonly dot = input(false);
  readonly icon = input<string | undefined>();
  readonly rounded = input(true);
  
  get badgeClasses(): string {
    const base = 'inline-flex items-center gap-1.5 font-semibold tracking-wide';
    
    const variants: Record<BadgeVariant, string> = {
      primary: 'bg-blue-100 text-blue-700',
      success: 'bg-emerald-100 text-emerald-700',
      warning: 'bg-amber-100 text-amber-700',
      danger: 'bg-red-100 text-red-700',
      gray: 'bg-gray-100 text-gray-600',
      blue: 'bg-blue-100 text-blue-700',
      purple: 'bg-purple-100 text-purple-700',
    };
    
    const sizes: Record<BadgeSize, string> = {
      sm: 'px-2 py-0.5 text-[10px]',
      md: 'px-2.5 py-1 text-xs',
      lg: 'px-3 py-1.5 text-sm',
    };
    
    const roundedClass = this.rounded() ? 'rounded-full' : 'rounded-lg';
    
    return `${base} ${variants[this.variant()]} ${sizes[this.size()]} ${roundedClass}`;
  }
  
  get dotClasses(): string {
    const base = 'w-1.5 h-1.5 rounded-full';
    
    const variants: Record<BadgeVariant, string> = {
      primary: 'bg-blue-500',
      success: 'bg-emerald-500 animate-pulse',
      warning: 'bg-amber-500',
      danger: 'bg-red-500',
      gray: 'bg-gray-500',
      blue: 'bg-blue-500',
      purple: 'bg-purple-500',
    };
    
    return `${base} ${variants[this.variant()]}`;
  }
  
  get iconSize(): number {
    const sizes: Record<BadgeSize, number> = { sm: 10, md: 12, lg: 14 };
    return sizes[this.size()];
  }
}
