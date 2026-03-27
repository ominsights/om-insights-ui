/**
 * Card Component
 * Modern glass-morphism card with beautiful styling
 */

import { Component, input, ChangeDetectionStrategy } from '@angular/core';


@Component({
  selector: 'app-card',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="cardClasses">
      @if (hasHeader()) {
        <div class="px-6 py-5 border-b border-gray-100">
          <ng-content select="[card-header]"></ng-content>
        </div>
      }
      
      <div [class]="bodyClasses">
        <ng-content></ng-content>
      </div>
      
      @if (hasFooter()) {
        <div class="px-6 py-4 bg-gray-50/50 border-t border-gray-100">
          <ng-content select="[card-footer]"></ng-content>
        </div>
      }
    </div>
  `,
})
export class CardComponent {
  readonly hasHeader = input(false);
  readonly hasFooter = input(false);
  readonly noPadding = input(false);
  readonly hover = input(false);
  readonly clickable = input(false);
  readonly glass = input(true);
  
  get cardClasses(): string {
    const base = this.glass() 
      ? 'bg-white/80 backdrop-blur-xl rounded-2xl border border-white/20 shadow-xl shadow-gray-200/50' 
      : 'bg-white rounded-2xl shadow-sm border border-gray-100';
    const hoverClass = this.hover() ? 'hover:shadow-2xl hover:-translate-y-1 transition-all duration-300' : '';
    const clickableClass = this.clickable() ? 'cursor-pointer' : '';
    
    return `${base} ${hoverClass} ${clickableClass} overflow-hidden`.trim();
  }
  
  get bodyClasses(): string {
    return this.noPadding() ? '' : 'p-6';
  }
}
