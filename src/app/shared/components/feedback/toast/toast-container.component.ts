/**
 * Toast Container Component
 * Displays toast notifications
 */

import { Component, inject, ChangeDetectionStrategy } from '@angular/core';

import {
  CircleCheck,
  CircleAlert,
  CircleX,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  TriangleAlert,
  X,
} from 'lucide-angular';
import { ToastService, Toast, ToastType } from '@core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({ CircleAlert, CircleCheck, CircleX, TriangleAlert, X }),
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div 
      class="fixed left-4 right-4 z-90 flex flex-col gap-2 sm:left-auto sm:max-w-sm"
      style="top: calc(var(--owner-top-nav-height, 0px) + 1rem + env(safe-area-inset-top));"
      aria-live="polite"
    >
      @for (toast of toastService.toasts(); track toast.id) {
        <div 
          [class]="getToastClasses(toast.type)"
          class="animate-slide-up"
          role="alert"
        >
          <div class="flex items-start gap-3">
            <lucide-icon 
              [name]="getIcon(toast.type)" 
              [size]="20"
              [class]="getIconClasses(toast.type)"
            ></lucide-icon>
            
            <div class="flex-1 min-w-0">
              <p class="font-medium text-sm">{{ toast.title }}</p>
              @if (toast.message) {
                <p class="text-sm opacity-90 mt-0.5">{{ toast.message }}</p>
              }
              @if (toast.action) {
                <button 
                  class="text-sm font-medium mt-2 hover:underline"
                  (click)="toast.action.callback(); dismiss(toast.id)"
                >
                  {{ toast.action.label }}
                </button>
              }
            </div>
            
            @if (toast.dismissible) {
              <button 
                class="flex-shrink-0 opacity-70 hover:opacity-100 transition-opacity"
                (click)="dismiss(toast.id)"
                aria-label="Dismiss"
              >
                <lucide-icon name="x" [size]="16"></lucide-icon>
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);
  
  getToastClasses(type: ToastType): string {
    const base = 'p-4 rounded-lg shadow-lg border';
    
    const variants: Record<ToastType, string> = {
      success: 'bg-green-50 border-green-200 text-green-800',
      error: 'bg-red-50 border-red-200 text-red-800',
      warning: 'bg-yellow-50 border-yellow-200 text-yellow-800',
      info: 'bg-blue-50 border-blue-200 text-blue-800',
    };
    
    return `${base} ${variants[type]}`;
  }
  
  getIcon(type: ToastType): string {
    const icons: Record<ToastType, string> = {
      success: 'circle-check',
      error: 'circle-x',
      warning: 'triangle-alert',
      info: 'circle-alert',
    };
    return icons[type];
  }
  
  getIconClasses(type: ToastType): string {
    const colors: Record<ToastType, string> = {
      success: 'text-green-500',
      error: 'text-red-500',
      warning: 'text-yellow-500',
      info: 'text-blue-500',
    };
    return colors[type];
  }
  
  dismiss(id: string): void {
    this.toastService.dismiss(id);
  }
}
