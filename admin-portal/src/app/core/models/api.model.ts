/**
 * API Request/Response Models
 * Type-safe API contracts
 */

import { Business, BusinessStatus, BusinessToolConfig } from './business.model';

// ============================================================================
// Generic API Response Wrapper
// ============================================================================

export interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
  timestamp: string;
}

export interface ApiError {
  success: false;
  error_code: string;
  message: string;
  trace_id?: string;
  timestamp: string;
  error_context?: {
    stage?: string;
    component?: string;
    location?: string;
    details?: Record<string, unknown>;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
}

// ============================================================================
// Registration API
// ============================================================================

export interface RegisterBusinessRequest {
  business_name: string;
  category: string;
  city: string;
  area: string;
  whatsapp_number: string;
  owner_name: string;
  owner_email?: string;
  website_url?: string;
  google_maps_url?: string;
}

export interface RegisterBusinessResponse {
  business_id: string;
  status: BusinessStatus;
  next_step: 'otp_verification';
  otp_sent_to: string;
  message: string;
}

// ============================================================================
// OTP Verification API
// ============================================================================

export interface VerifyOtpRequest {
  business_id: string;
  otp: string;
}

export interface VerifyOtpResponse {
  success: boolean;
  business_id: string;
  status: BusinessStatus;
  message: string;
  next_step: 'complete_profile' | null;
  attempts_remaining: number | null;
}

export interface ResendOtpResponse {
  success: boolean;
  message: string;
}

// ============================================================================
// Business Profile API
// ============================================================================

export interface UpdateBusinessRequest {
  business_name?: string;
  category?: string;
  city?: string;
  area?: string;
  address?: string;
  landmark?: string;
  pincode?: string;
  phone?: string;
  email?: string;
  website?: string;
  owner_name?: string;
  owner_email?: string;
}

export interface DeleteBusinessResponse {
  deleted: boolean;
  business_id: string;
}

// ============================================================================
// Status API
// ============================================================================

export interface ChangeStatusRequest {
  new_status: BusinessStatus;
  reason?: string;
}

export interface ChangeStatusResponse {
  business_id: string;
  previous_status: BusinessStatus;
  new_status: BusinessStatus;
  changed_at: string;
  message: string;
}

// ============================================================================
// Tools API
// ============================================================================

export interface UpdateToolsRequest {
  enable_tools?: string[];
  disable_tools?: string[];
}

// ============================================================================
// Query Parameters
// ============================================================================

export interface BusinessListParams {
  page?: number;
  page_size?: number;
  status?: BusinessStatus;
  domain?: string;
  city?: string;
  search?: string;
  sort_by?: 'created_at' | 'updated_at' | 'business_name';
  sort_order?: 'asc' | 'desc';
}

// ============================================================================
// Health Check
// ============================================================================

export interface HealthCheckResponse {
  status: 'healthy' | 'unhealthy';
  service: string;
  version: string;
  timestamp: string;
}
