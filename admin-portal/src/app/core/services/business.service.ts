/**
 * Business Service
 * Handles all business-related API operations
 */

import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
  Business,
  BusinessToolConfig,
  RegisterBusinessRequest,
  RegisterBusinessResponse,
  VerifyOtpRequest,
  VerifyOtpResponse,
  ResendOtpResponse,
  UpdateBusinessRequest,
  DeleteBusinessResponse,
  ChangeStatusRequest,
  ChangeStatusResponse,
  UpdateToolsRequest,
  BusinessListParams,
  PaginatedResponse,
} from '../models';

@Injectable({
  providedIn: 'root'
})
export class BusinessService {
  private readonly api = inject(ApiService);
  private readonly basePath = '/business';
  
  // ============================================================================
  // Registration & Verification
  // ============================================================================
  
  /**
   * Register a new business
   * Sends OTP to the provided WhatsApp number
   */
  register(request: RegisterBusinessRequest): Observable<RegisterBusinessResponse> {
    return this.api.post<RegisterBusinessResponse>(
      `${this.basePath}/register`,
      request
    );
  }
  
  /**
   * Verify OTP for business registration
   */
  verifyOtp(request: VerifyOtpRequest): Observable<VerifyOtpResponse> {
    return this.api.post<VerifyOtpResponse>(
      `${this.basePath}/verify-otp`,
      request
    );
  }
  
  /**
   * Resend OTP to business WhatsApp number
   */
  resendOtp(businessId: string): Observable<ResendOtpResponse> {
    return this.api.post<ResendOtpResponse>(
      `${this.basePath}/${businessId}/resend-otp`,
      {}
    );
  }
  
  // ============================================================================
  // Business Profile CRUD
  // ============================================================================
  
  /**
   * Get business by ID
   */
  getById(businessId: string): Observable<Business> {
    return this.api.get<Business>(`${this.basePath}/${businessId}`);
  }
  
  /**
   * Get list of businesses with filtering and pagination
   * NOTE: This endpoint is not yet implemented in the backend
   * For now, returns empty list - backend needs to add GET /v1/business endpoint
   */
  getList(params?: BusinessListParams): Observable<PaginatedResponse<Business>> {
    // TODO: Backend needs to implement GET /v1/business with query params
    // For now, return mock data or empty list
    return this.api.get<PaginatedResponse<Business>>(`${this.basePath}`, {
      params: params as Record<string, string>
    });
  }
  
  /**
   * Update business profile
   */
  update(businessId: string, request: UpdateBusinessRequest): Observable<Business> {
    return this.api.put<Business>(
      `${this.basePath}/${businessId}`,
      request
    );
  }
  
  /**
   * Soft delete business
   */
  delete(businessId: string): Observable<DeleteBusinessResponse> {
    return this.api.delete<DeleteBusinessResponse>(`${this.basePath}/${businessId}`);
  }
  
  // ============================================================================
  // Status Management
  // ============================================================================
  
  /**
   * Change business status
   */
  changeStatus(businessId: string, request: ChangeStatusRequest): Observable<ChangeStatusResponse> {
    return this.api.post<ChangeStatusResponse>(
      `${this.basePath}/${businessId}/status`,
      request
    );
  }
  
  // ============================================================================
  // Tool Configuration
  // ============================================================================
  
  /**
   * Get tool configuration for a business
   */
  getTools(businessId: string): Observable<BusinessToolConfig> {
    return this.api.get<BusinessToolConfig>(`${this.basePath}/${businessId}/tools`);
  }
  
  /**
   * Update tool configuration
   */
  updateTools(businessId: string, request: UpdateToolsRequest): Observable<BusinessToolConfig> {
    return this.api.post<BusinessToolConfig>(
      `${this.basePath}/${businessId}/tools`,
      request
    );
  }
  
  // ============================================================================
  // Health Check
  // ============================================================================
  
  /**
   * Check API health
   */
  healthCheck(): Observable<{ status: string; service: string; version: string; timestamp: string }> {
    return this.api.get<{ status: string; service: string; version: string; timestamp: string }>(
      `${this.basePath}/health`
    );
  }
}
