/**
 * User & Authentication Models
 */

export enum UserRole {
  BUSINESS_OWNER = 'business_owner',
  ADMIN = 'admin',
  SUPER_ADMIN = 'super_admin'
}

export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: UserRole;
  business_id?: string; // For business owners
  avatar_url?: string;
  is_verified: boolean;
  created_at: string;
  last_login?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  phone: string;
  password: string;
}

export interface AuthResponse {
  success: boolean;
  user: User;
  token: string;
  message?: string;
}

export interface OtpVerifyRequest {
  phone: string;
  otp: string;
}
