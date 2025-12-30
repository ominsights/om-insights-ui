/**
 * Empty State Component
 * Beautiful placeholder for empty lists/data
 */

import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div class="relative mb-6">
        <div class="w-24 h-24 rounded-3xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
          <lucide-icon [name]="icon" [size]="48" class="text-gray-400"></lucide-icon>
        </div>
        <div class="absolute -bottom-2 -right-2 w-10 h-10 rounded-xl bg-white shadow-lg flex items-center justify-center">
          <lucide-icon name="search-x" [size]="20" class="text-gray-400"></lucide-icon>
        </div>
      </div>
      
      <h3 class="text-xl font-bold text-gray-900 mb-2">{{ title }}</h3>
      
      @if (description) {
        <p class="text-gray-500 max-w-md mb-8">{{ description }}</p>
      }
      
      @if (actionLabel) {
        <button (click)="action.emit()" class="btn-primary btn-md">
          @if (actionIcon) {
            <lucide-icon [name]="actionIcon" [size]="18"></lucide-icon>
          }
          {{ actionLabel }}
        </button>
      }
    </div>
  `,
})
export class EmptyStateComponent {
  @Input() icon = 'inbox';
  @Input() title = 'No data found';
  @Input() description?: string;
  @Input() actionLabel?: string;
  @Input() actionIcon?: string;
  
  @Output() action = new EventEmitter<void>();
}
