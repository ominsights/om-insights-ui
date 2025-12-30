/**
 * Spinner Component
 * Beautiful loading indicator with gradient
 */

import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule } from 'lucide-angular';

export type SpinnerSize = 'sm' | 'md' | 'lg' | 'xl';

@Component({
  selector: 'app-spinner',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="containerClasses" role="status" aria-label="Loading">
      <div [class]="spinnerWrapperClasses">
        <lucide-icon name="loader-2" [size]="iconSize" class="animate-spin text-blue-600"></lucide-icon>
      </div>
      @if (text) {
        <span [class]="textClasses">{{ text }}</span>
      }
      <span class="sr-only">Loading...</span>
    </div>
  `,
})
export class SpinnerComponent {
  @Input() size: SpinnerSize = 'md';
  @Input() text?: string;
  @Input() centered = false;
  @Input() overlay = false;
  
  get containerClasses(): string {
    const base = 'inline-flex flex-col items-center gap-3';
    const centeredClass = this.centered ? 'justify-center w-full' : '';
    const overlayClass = this.overlay 
      ? 'fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex items-center justify-center' 
      : '';
    
    return `${base} ${centeredClass} ${overlayClass}`.trim();
  }
  
  get spinnerWrapperClasses(): string {
    const sizes: Record<SpinnerSize, string> = {
      sm: 'w-8 h-8',
      md: 'w-12 h-12',
      lg: 'w-16 h-16',
      xl: 'w-24 h-24',
    };
    
    return `${sizes[this.size]} rounded-2xl bg-gradient-to-br from-blue-50 to-purple-50 flex items-center justify-center`;
  }
  
  get iconSize(): number {
    const sizes: Record<SpinnerSize, number> = { sm: 16, md: 24, lg: 32, xl: 48 };
    return sizes[this.size];
  }
  
  get textClasses(): string {
    const sizes: Record<SpinnerSize, string> = {
      sm: 'text-xs',
      md: 'text-sm',
      lg: 'text-base',
      xl: 'text-lg',
    };
    
    return `text-gray-500 font-medium ${sizes[this.size]}`;
  }
}
