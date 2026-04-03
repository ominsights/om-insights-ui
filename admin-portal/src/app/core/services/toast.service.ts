/**
 * Toast Notification Service
 * Signal-based toast notifications
 */

import { Injectable, signal, computed } from '@angular/core';
import { TOAST_DURATIONS } from '@core/config/app.config';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration: number;
  dismissible: boolean;
  action?: {
    label: string;
    callback: () => void;
  };
}

export interface ToastOptions {
  title: string;
  message?: string;
  duration?: number;
  dismissible?: boolean;
  action?: {
    label: string;
    callback: () => void;
  };
}

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  // Signal-based state
  private readonly _toasts = signal<Toast[]>([]);
  
  // Public computed signals
  readonly toasts = computed(() => this._toasts());
  readonly hasToasts = computed(() => this._toasts().length > 0);
  
  private idCounter = 0;
  private timerMap = new Map<string, ReturnType<typeof setTimeout>>();
  
  /**
   * Show success toast
   */
  success(options: ToastOptions | string): void {
    this.show('success', options);
  }
  
  /**
   * Show error toast
   */
  error(options: ToastOptions | string): void {
    this.show('error', options);
  }
  
  /**
   * Show warning toast
   */
  warning(options: ToastOptions | string): void {
    this.show('warning', options);
  }
  
  /**
   * Show info toast
   */
  info(options: ToastOptions | string): void {
    this.show('info', options);
  }
  
  /**
   * Dismiss a specific toast
   */
  dismiss(id: string): void {
    // Clear auto-dismiss timer if it exists
    const timer = this.timerMap.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timerMap.delete(id);
    }
    this._toasts.update(toasts => toasts.filter(t => t.id !== id));
  }
  
  /**
   * Dismiss all toasts
   */
  dismissAll(): void {
    // Clear all pending timers
    this.timerMap.forEach(timer => clearTimeout(timer));
    this.timerMap.clear();
    this._toasts.set([]);
  }
  
  /**
   * Show toast with type
   */
  private show(type: ToastType, options: ToastOptions | string): void {
    const normalizedOptions: ToastOptions = typeof options === 'string' 
      ? { title: options } 
      : options;
    
    const toast: Toast = {
      id: this.generateId(),
      type,
      title: normalizedOptions.title,
      message: normalizedOptions.message,
      duration: normalizedOptions.duration ?? TOAST_DURATIONS[type],
      dismissible: normalizedOptions.dismissible ?? true,
      action: normalizedOptions.action,
    };
    
    this._toasts.update(toasts => [...toasts, toast]);
    
    // Auto-dismiss after duration
    if (toast.duration > 0) {
      const timer = setTimeout(() => {
        this.timerMap.delete(toast.id);
        this.dismiss(toast.id);
      }, toast.duration);
      this.timerMap.set(toast.id, timer);
    }
  }
  
  /**
   * Generate unique toast ID
   */
  private generateId(): string {
    return `toast-${++this.idCounter}-${Date.now()}`;
  }
}
