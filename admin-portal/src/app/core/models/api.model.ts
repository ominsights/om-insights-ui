/**
 * API Response Models
 * Standard response format from business-service
 */

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  error?: ApiError;
}

export interface ApiError {
  code?: string;
  error_code?: string;
  message: string;
  details?: ValidationError[];
  // Legacy fields for compatibility with existing api.service.ts
  success?: boolean;
  timestamp?: string;
}

export interface ValidationError {
  field: string;
  message: string;
}

export interface PaginatedData<T> {
  items: T[];
  pagination: Pagination;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

// Paginated response format (for compatibility with business.store.ts)
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

// Auth specific response data
export interface AuthData {
  user: import('./user.model').User;
  access_token: string;
  refresh_token: string;
  token_type?: string;
  expires_in: number;
}

export interface RefreshData {
  access_token: string;
  token_type?: string;
  expires_in: number;
}

export interface OtpData {
  expires_in: number;
  resend_available_in?: number;
}

// Business request types (for compatibility with business.store.ts)
export interface RegisterBusinessRequest {
  business_name: string;
  category: string;
  city: string;
  area: string;
  address?: string;
  pincode?: string;
  whatsapp_number: string;
  phone?: string;
  email?: string;
  website?: string;
  owner_name: string;
}

export interface VerifyOtpRequest {
  business_id: string;
  otp: string;
}

export interface UpdateBusinessRequest {
  business_name?: string;
  category?: string;
  location?: {
    city?: string;
    area?: string;
    address?: string;
    pincode?: string;
  };
  contact?: {
    phone?: string;
    whatsapp?: string;
    email?: string;
    website?: string;
  };
}

export interface ChangeStatusRequest {
  new_status: string;
  reason?: string;
}

export interface UpdateToolsRequest {
  custom_tools?: string[];
  disabled_tools?: string[];
}

export interface BusinessListParams {
  page?: number;
  page_size?: number;
  status?: string;
  domain?: string;
  city?: string;
  search?: string;
}

// Error codes from backend
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_TOKEN'
  | 'INVALID_REFRESH_TOKEN'
  | 'MISSING_TOKEN'
  | 'INVALID_OTP'
  | 'OTP_EXPIRED'
  | 'EMAIL_EXISTS'
  | 'PHONE_EXISTS'
  | 'BUSINESS_EXISTS'
  | 'NO_BUSINESS'
  | 'NOT_OWNER'
  | 'NOT_ADMIN'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_NOT_VERIFIED'
  | 'RATE_LIMITED'
  | 'INVALID_TRANSITION'
  | 'INTERNAL_ERROR';
