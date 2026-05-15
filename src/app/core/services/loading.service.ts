/**
 * Loading Service
 * Manages global loading state using a request counter pattern.
 *
 * Every HTTP request increments the counter via show() and decrements via hide().
 * The loading bar is visible whenever the counter is > 0.
 * A small debounce on hide prevents flicker when requests complete in rapid succession.
 */

import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class LoadingService {
  private loadingCount = 0;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;

  readonly isLoading = signal(false);

  show(): void {
    // Cancel any pending hide — a new request just started
    if (this.hideTimer !== null) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }

    this.loadingCount++;
    this.isLoading.set(true);
  }

  hide(): void {
    this.loadingCount = Math.max(0, this.loadingCount - 1);

    if (this.loadingCount === 0) {
      // Small debounce to prevent flicker between rapid sequential requests
      this.hideTimer = setTimeout(() => {
        this.hideTimer = null;
        if (this.loadingCount === 0) {
          this.isLoading.set(false);
        }
      }, 150);
    }
  }

  reset(): void {
    this.loadingCount = 0;
    if (this.hideTimer !== null) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    this.isLoading.set(false);
  }
}
