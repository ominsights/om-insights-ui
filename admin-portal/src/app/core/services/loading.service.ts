/**
 * Loading Service
 * Manages global loading state
 */

import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class LoadingService {
  private loadingCount = signal(0);
  readonly isLoading = signal(false);
  
  show(): void {
    this.loadingCount.update(count => count + 1);
    this.isLoading.set(true);
  }
  
  hide(): void {
    this.loadingCount.update(count => Math.max(0, count - 1));
    
    // Only hide when all requests are complete
    if (this.loadingCount() === 0) {
      // Small delay to prevent flashing
      setTimeout(() => {
        if (this.loadingCount() === 0) {
          this.isLoading.set(false);
        }
      }, 100);
    }
  }
  
  reset(): void {
    this.loadingCount.set(0);
    this.isLoading.set(false);
  }
}
