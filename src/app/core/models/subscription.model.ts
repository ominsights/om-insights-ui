/**
 * Typed Plan & Usage contracts returned by Business Service for plan catalogs,
 * subscription snapshots, usage meters, pending plan changes, and entitlement denials.
 */
export type PlanCode = 'free' | 'starter' | 'professional' | 'chambers' | 'enterprise';
export type SubscriptionStatus = 'free' | 'active' | 'past_due' | 'cancelled' | 'expired';

export interface UsageLimit {
  used: number;
  limit: number;
  remaining: number | null;
  cycle_key?: string | null;
  cycle_scope?: 'daily' | 'monthly' | 'current' | string | null;
  reset_label?: string | null;
  is_exceeded: boolean;
}

export interface PlanConfig {
  plan_code: PlanCode;
  display_name: string;
  price_monthly_inr?: number | null;
  price_annual_inr?: number | null;
  limits: Record<string, number | boolean>;
  rate_limits: Record<string, number>;
  action_keys: string[];
  cost_unit_weights: Record<string, number>;
  usage_labels?: Record<string, string>;
  usage_upgrade_labels?: Record<string, string>;
  limit_labels?: Record<string, string>;
  limit_display_keys?: string[];
  plan_promise?: string | null;
  sort_order: number;
  self_serve_checkout_enabled?: boolean;
  is_active: boolean;
}

export interface AccessGrant {
  grant_id: string;
  grant_type: string;
  plan_code: PlanCode;
  starts_at: string;
  expires_at: string;
  granted_to_user_id?: string | null;
  reason?: string | null;
}

export interface SubscriptionSnapshot {
  plan: PlanCode;
  status: SubscriptionStatus;
  renews_at?: string | null;
  entitlements: Record<string, UsageLimit>;
  limits: Record<string, number | boolean>;
  active_grant?: AccessGrant | null;
  pending_plan_change?: PendingPlanChange | null;
  recommended_upgrade?: PlanCode | null;
}

export interface PendingPlanChange {
  plan_change_request_id: string;
  request_type: 'downgrade';
  current_plan_code: PlanCode;
  target_plan_code: PlanCode;
  status: 'pending' | 'applied' | 'cancelled' | 'superseded';
  effective_at?: string | null;
  requested_at: string;
  note?: string | null;
}

export interface SubscriptionUsageSnapshot {
  plan: PlanCode;
  status: SubscriptionStatus;
  usage: Record<string, UsageLimit>;
}

export interface EntitlementDenial {
  code: 'ENTITLEMENT_LIMIT_REACHED';
  message: string;
  action: string;
  current_plan: PlanCode;
  recommended_plan?: PlanCode | null;
  usage: { used: number; limit: number };
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}
