/**
 * Button Component
 * Modern button with gradients, shadows, and animations
 */

import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';

import { LucideAngularModule } from 'lucide-angular';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'app-button',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      [type]="type()"
      [disabled]="disabled() || loading()"
      [class]="buttonClasses"
      (click)="handleClick($event)"
    >
      @if (loading()) {
        <lucide-icon name="loader-2" class="animate-spin" [size]="iconSize"></lucide-icon>
      } @else if (iconLeft()) {
        <lucide-icon [name]="iconLeft()!" [size]="iconSize"></lucide-icon>
      }
      
      <span [class.sr-only]="iconOnly()"><ng-content></ng-content></span>
      
      @if (!loading() && iconRight()) {
        <lucide-icon [name]="iconRight()!" [size]="iconSize"></lucide-icon>
      }
    </button>
  `,
})
export class ButtonComponent {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly type = input<'button' | 'submit' | 'reset'>('button');
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly iconLeft = input<string | undefined>();
  readonly iconRight = input<string | undefined>();
  readonly iconOnly = input(false);
  readonly fullWidth = input(false);
  
  readonly clicked = output<MouseEvent>();
  
  get buttonClasses(): string {
    const base = 'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-300 focus:outline-none focus:ring-4 disabled:opacity-50 disabled:cursor-not-allowed transform active:scale-[0.98]';
    
    const variants: Record<ButtonVariant, string> = {
      primary: 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40 hover:-translate-y-0.5 focus:ring-blue-500/30',
      secondary: 'bg-white text-gray-700 border-2 border-gray-200 hover:border-gray-300 hover:bg-gray-50 shadow-sm hover:shadow-md focus:ring-gray-500/20',
      danger: 'bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg shadow-red-500/30 hover:shadow-xl hover:shadow-red-500/40 hover:-translate-y-0.5 focus:ring-red-500/30',
      ghost: 'bg-transparent text-gray-600 hover:bg-gray-100 hover:text-gray-900 focus:ring-gray-500/20',
      link: 'bg-transparent text-blue-600 hover:text-blue-700 hover:underline focus:ring-blue-500/20 p-0',
    };
    
    const sizes: Record<ButtonSize, string> = {
      sm: 'px-4 py-2 text-xs',
      md: 'px-5 py-2.5 text-sm',
      lg: 'px-6 py-3 text-base',
    };
    
    const width = this.fullWidth() ? 'w-full' : '';
    const iconOnlyPadding = this.iconOnly() ? this.getIconOnlyPadding() : '';
    
    return `${base} ${variants[this.variant()]} ${this.variant() !== 'link' ? sizes[this.size()] : ''} ${width} ${iconOnlyPadding}`.trim();
  }
  
  get iconSize(): number {
    const sizes: Record<ButtonSize, number> = { sm: 14, md: 16, lg: 20 };
    return sizes[this.size()];
  }
  
  private getIconOnlyPadding(): string {
    const paddings: Record<ButtonSize, string> = { sm: '!px-2', md: '!px-2.5', lg: '!px-3' };
    return paddings[this.size()];
  }
  
  handleClick(event: MouseEvent): void {
    if (!this.disabled() && !this.loading()) this.clicked.emit(event);
  }
}
