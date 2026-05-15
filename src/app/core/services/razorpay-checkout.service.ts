/**
 * Browser-only Razorpay checkout adapter for Plan & Usage. It loads Razorpay's
 * script, opens the provider widget, and returns the provider response to PaymentService.
 */
import { Injectable } from '@angular/core';
import { RazorpayCheckoutOptions, RazorpayPaymentResponse } from '@core/models/payment.model';

export type RazorpayResult =
  | { status: 'success'; response: RazorpayPaymentResponse }
  | { status: 'closed' }
  | { status: 'unavailable' };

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
    // Live and test modes both use the real Razorpay Checkout script. Do not
    // add local fake-success shortcuts here; backend confirmation owns access.
    const loaded = await this.ensureScript();
    if (!loaded || !window.Razorpay) {
      return { status: 'unavailable' };
    }
    const Razorpay = window.Razorpay;

    return new Promise<RazorpayResult>(resolve => {
      let resolved = false;
      let closeWatchId: number | null = null;
      let openTimeoutId: number | null = null;
      let sawRazorpayFrame = false;
      const finish = (result: RazorpayResult): void => {
        if (resolved) return;
        resolved = true;
        if (closeWatchId !== null) {
          window.clearInterval(closeWatchId);
        }
        if (openTimeoutId !== null) {
          window.clearTimeout(openTimeoutId);
        }
        resolve(result);
      };
      const checkout = new Razorpay({
        ...options,
        handler: (response: RazorpayPaymentResponse) => {
          finish({ status: 'success', response });
        },
        modal: {
          ondismiss: () => {
            finish({ status: 'closed' });
          },
        },
      });
      checkout.open();
      openTimeoutId = window.setTimeout(() => {
        if (!sawRazorpayFrame) {
          finish({ status: 'unavailable' });
        }
      }, 20000);
      closeWatchId = window.setInterval(() => {
        const hasRazorpayFrame = Array.from(
          document.querySelectorAll('iframe[src*="razorpay.com"], iframe[name*="razorpay" i]')
        ).some(frame => frame instanceof HTMLElement && frame.offsetParent !== null);
        sawRazorpayFrame = sawRazorpayFrame || hasRazorpayFrame;
        if (!hasRazorpayFrame && sawRazorpayFrame) {
          finish({ status: 'closed' });
        }
      }, 1000);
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
