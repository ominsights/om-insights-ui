/**
 * Empty State Component
 * Beautiful placeholder for empty lists/data
 */

import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';

import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div class="relative mb-6">
        <div class="w-24 h-24 rounded-3xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
          <lucide-icon [name]="icon()" [size]="48" class="text-gray-400"></lucide-icon>
        </div>
        <div class="absolute -bottom-2 -right-2 w-10 h-10 rounded-xl bg-white shadow-lg flex items-center justify-center">
          <lucide-icon name="search-x" [size]="20" class="text-gray-400"></lucide-icon>
        </div>
      </div>
      
      <h3 class="text-xl font-bold text-gray-900 mb-2">{{ title() }}</h3>
      
      @if (description()) {
        <p class="text-gray-500 max-w-md mb-8">{{ description() }}</p>
      }
      
      @if (actionLabel()) {
        <button (click)="action.emit()" class="btn-primary btn-md">
          @if (actionIcon()) {
            <lucide-icon [name]="actionIcon()!" [size]="18"></lucide-icon>
          }
          {{ actionLabel() }}
        </button>
      }
    </div>
  `,
})
export class EmptyStateComponent {
  readonly icon = input('inbox');
  readonly title = input('No data found');
  readonly description = input<string | undefined>();
  readonly actionLabel = input<string | undefined>();
  readonly actionIcon = input<string | undefined>();
  
  readonly action = output<void>();
}
