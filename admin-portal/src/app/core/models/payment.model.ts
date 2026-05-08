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

export interface RazorpayPaymentResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface ConfirmCheckoutRequest extends RazorpayPaymentResponse {}

export interface CheckoutConfirmation {
  status: string;
  handled?: boolean;
  business_id?: string;
  plan_code?: PlanCode;
}

export type PlanChangeRequestStatus = 'pending' | 'applied' | 'cancelled' | 'superseded';

export interface PlanChangeRequest {
  plan_change_request_id: string;
  business_id: string;
  user_id?: string | null;
  request_type: 'downgrade';
  current_plan_code: PlanCode;
  target_plan_code: PlanCode;
  status: PlanChangeRequestStatus;
  effective_at?: string | null;
  requested_at: string;
  handled_at?: string | null;
  note?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateDowngradeRequest {
  target_plan_code: PlanCode;
}

export interface EnterpriseInquiryRequest {
  contact_name: string;
  work_email: string;
  phone?: string | null;
  firm_name?: string | null;
  expected_seats?: number | null;
  message?: string | null;
}

export interface EnterpriseInquiryRecord extends EnterpriseInquiryRequest {
  enterprise_inquiry_id: string;
  business_id: string;
  user_id?: string | null;
  current_plan_code?: PlanCode | null;
  status: 'received' | 'contacted' | 'closed';
  created_at: string;
  updated_at: string;
}

export interface PaymentRecord {
  payment_id: string;
  plan_code?: PlanCode | null;
  billing_cycle?: BillingCycle | null;
  provider_payment_id?: string | null;
  provider_order_id?: string | null;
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
