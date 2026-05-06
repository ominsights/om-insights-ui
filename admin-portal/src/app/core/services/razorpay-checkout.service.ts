import { Injectable } from '@angular/core';
import { RazorpayCheckoutOptions } from '@core/models/payment.model';

type RazorpayResult = 'success' | 'closed' | 'unavailable';

interface RazorpayConstructor {
  new (options: Record<string, unknown>): { open: () => void };
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

@Injectable({ providedIn: 'root' })
export class RazorpayCheckoutService {
  private readonly scriptTimeoutMs = 8000;
  private scriptPromise: Promise<boolean> | null = null;

  async open(options: RazorpayCheckoutOptions): Promise<RazorpayResult> {
    if (options.test_mode && options.order_id?.startsWith('order_fake_')) {
      return 'closed';
    }
    const loaded = await this.ensureScript();
    if (!loaded || !window.Razorpay) {
      return 'unavailable';
    }
    const Razorpay = window.Razorpay;

    return new Promise<RazorpayResult>(resolve => {
      let resolved = false;
      const checkout = new Razorpay({
        ...options,
        handler: () => {
          resolved = true;
          resolve('success');
        },
        modal: {
          ondismiss: () => {
            if (!resolved) {
              resolve('closed');
            }
          },
        },
      });
      checkout.open();
    });
  }

  private ensureScript(): Promise<boolean> {
    if (window.Razorpay) {
      return Promise.resolve(true);
    }
    if (this.scriptPromise) {
      return this.scriptPromise;
    }
    this.scriptPromise = new Promise(resolve => {
      let settled = false;
      const finish = (loaded: boolean): void => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        if (!loaded) {
          this.scriptPromise = null;
        }
        resolve(loaded);
      };
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      const timeoutId = window.setTimeout(() => finish(false), this.scriptTimeoutMs);
      script.onload = () => finish(true);
      script.onerror = () => finish(false);
      document.body.appendChild(script);
    });
    return this.scriptPromise;
  }
}
