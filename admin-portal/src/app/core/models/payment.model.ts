import { PlanCode } from './subscription.model';

export type BillingCycle = 'annual' | 'monthly';
export type CheckoutIntentStatus = 'created' | 'opened' | 'captured' | 'failed' | 'expired' | 'abandoned';

export interface CheckoutIntent {
  checkout_intent_id: string;
  business_id: string;
  user_id?: string | null;
  plan_code: PlanCode;
  billing_cycle: BillingCycle;
  idempotency_key: string;
  provider: string;
  provider_order_id?: string | null;
  provider_subscription_id?: string | null;
  provider_checkout_reference?: string | null;
  amount_inr: number;
  currency: string;
  status: CheckoutIntentStatus;
  is_test: boolean;
  checkout_options: RazorpayCheckoutOptions;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  order_id?: string | null;
  name?: string;
  description?: string;
  notes?: Record<string, unknown>;
  prefill?: Record<string, unknown>;
  theme?: { color?: string };
  test_mode?: boolean;
}

export interface CreateCheckoutRequest {
  plan_code: PlanCode;
  billing_cycle: BillingCycle;
}

export interface PaymentRecord {
  payment_id: string;
  plan_code?: PlanCode | null;
  billing_cycle?: BillingCycle | null;
  amount_inr: number;
  currency: string;
  status: string;
  captured_at?: string | null;
  is_test: boolean;
  created_at: string;
}

export interface InvoiceRecord {
  invoice_id: string;
  payment_id: string;
  plan_code: PlanCode;
  billing_cycle: BillingCycle;
  amount_inr: number;
  currency: string;
  status: string;
  issued_at: string;
  is_test: boolean;
}

export interface BillingProfile {
  business_id: string;
  legal_name?: string | null;
  gstin?: string | null;
  billing_state_code?: string | null;
  billing_address?: string | null;
  invoice_email?: string | null;
  tax_treatment: string;
}
