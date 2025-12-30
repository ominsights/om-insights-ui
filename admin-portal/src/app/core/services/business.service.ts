/**
 * Business Service
 * Handles business registration, profile, and analytics
 * Connected to business-service API
 */

import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';
import { Business, BusinessToolConfig } from '../models/business.model';
import { 
  ApiResponse, 
  RegisterBusinessRequest, 
  VerifyOtpRequest, 
  UpdateBusinessRequest, 
  ChangeStatusRequest, 
  UpdateToolsRequest, 
  BusinessListParams, 
  PaginatedResponse 
} from '../models/api.model';
import { environment } from '../../../environments/environment';

export interface BusinessRegisterRequest {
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

export interface BusinessAnalytics {
  period: {
    start_date: string;
    end_date: string;
  };
  summary: {
    total_conversations: number;
    total_messages: number;
    unique_customers: number;
    avg_response_time_ms: number;
    satisfaction_score: number;
  };
  daily_stats: Array<{
    date: string;
    conversations: number;
    messages: number;
    unique_customers: number;
  }>;
  top_questions: Array<{
    question: string;
    count: number;
  }>;
  channel_breakdown: {
    whatsapp: number;
    web: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class BusinessService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;
  
  // Cached business data
  private readonly _currentBusiness = signal<Business | null>(null);
  private readonly _isLoading = signal(false);
  
  readonly currentBusiness = this._currentBusiness.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();

  // ============================================================================
  // User Business Methods (for owner portal)
  // ============================================================================
  
  /**
   * Register a new business for the current user
   */
  registerBusiness(data: BusinessRegisterRequest): Observable<Business> {
    this._isLoading.set(true);
    
    const payload = {
      ...data,
      whatsapp_number: data.whatsapp_number.startsWith('+') 
        ? data.whatsapp_number 
        : `+91${data.whatsapp_number}`
    };
    
    return this.http.post<ApiResponse<{ business: Business }>>(`${this.apiUrl}/businesses/register`, payload).pipe(
      tap(response => {
        if (response.success && response.data?.business) {
          this._currentBusiness.set(response.data.business);
        }
        this._isLoading.set(false);
      }),
      map(response => response.data.business),
      catchError(error => {
        this._isLoading.set(false);
        throw error;
      })
    );
  }
  
  /**
   * Get current user's business
   */
  getMyBusiness(): Observable<Business | null> {
    this._isLoading.set(true);
    
    return this.http.get<ApiResponse<{ business: Business }>>(`${this.apiUrl}/businesses/me`).pipe(
      tap(response => {
        if (response.success && response.data?.business) {
          this._currentBusiness.set(response.data.business);
        }
        this._isLoading.set(false);
      }),
      map(response => response.data?.business || null),
      catchError(error => {
        this._isLoading.set(false);
        if (error.status === 404) {
          this._currentBusiness.set(null);
          return of(null);
        }
        throw error;
      })
    );
  }

  /**
   * Update current user's business
   */
  updateMyBusiness(data: Partial<Business>): Observable<Business> {
    this._isLoading.set(true);
    
    return this.http.put<ApiResponse<{ business: Business }>>(`${this.apiUrl}/businesses/me`, data).pipe(
      tap(response => {
        if (response.success && response.data?.business) {
          this._currentBusiness.set(response.data.business);
        }
        this._isLoading.set(false);
      }),
      map(response => response.data.business),
      catchError(error => {
        this._isLoading.set(false);
        throw error;
      })
    );
  }
  
  /**
   * Initiate WhatsApp verification
   */
  verifyWhatsApp(whatsappNumber: string): Observable<{ expires_in: number }> {
    const formattedNumber = whatsappNumber.startsWith('+') 
      ? whatsappNumber 
      : `+91${whatsappNumber}`;
    
    return this.http.post<ApiResponse<{ expires_in: number }>>(`${this.apiUrl}/businesses/me/verify-whatsapp`, {
      whatsapp: formattedNumber
    }).pipe(
      map(response => response.data)
    );
  }
  
  /**
   * Verify WhatsApp OTP
   */
  verifyWhatsAppOtp(otp: string): Observable<Business> {
    return this.http.post<ApiResponse<{ business: Business }>>(`${this.apiUrl}/businesses/me/verify-whatsapp-otp`, {
      otp
    }).pipe(
      tap(response => {
        if (response.success && response.data?.business) {
          this._currentBusiness.set(response.data.business);
        }
      }),
      map(response => response.data.business)
    );
  }
  
  /**
   * Get business analytics
   */
  getAnalytics(startDate?: string, endDate?: string): Observable<BusinessAnalytics> {
    let params = new HttpParams();
    if (startDate) params = params.set('start_date', startDate);
    if (endDate) params = params.set('end_date', endDate);
    
    return this.http.get<ApiResponse<BusinessAnalytics>>(`${this.apiUrl}/businesses/me/analytics`, { params }).pipe(
      map(response => response.data)
    );
  }
  
  /**
   * Get tool configuration
   */
  getToolConfig(): Observable<BusinessToolConfig> {
    return this.http.get<ApiResponse<BusinessToolConfig>>(`${this.apiUrl}/businesses/me/tools`).pipe(
      map(response => response.data)
    );
  }
  
  /**
   * Update tool configuration
   */
  updateToolConfig(config: { custom_tools?: string[]; disabled_tools?: string[] }): Observable<BusinessToolConfig> {
    return this.http.post<ApiResponse<BusinessToolConfig>>(`${this.apiUrl}/businesses/me/tools`, config).pipe(
      map(response => response.data)
    );
  }
  
  /**
   * Clear cached business data
   */
  clearCache(): void {
    this._currentBusiness.set(null);
  }


  // ============================================================================
  // Legacy/Admin Methods (for business.store.ts compatibility)
  // ============================================================================
  
  /**
   * Register business (legacy method for store)
   */
  register(request: RegisterBusinessRequest): Observable<{ business_id: string; otp_sent_to: string }> {
    return this.http.post<ApiResponse<{ business: Business; otp_sent_to: string }>>(`${this.apiUrl}/business/register`, request).pipe(
      map(response => ({
        business_id: response.data.business.business_id,
        otp_sent_to: response.data.otp_sent_to
      }))
    );
  }

  /**
   * Verify OTP (legacy method for store)
   */
  verifyOtp(request: VerifyOtpRequest): Observable<{ success: boolean; message: string }> {
    return this.http.post<ApiResponse<void>>(`${this.apiUrl}/business/verify-otp`, request).pipe(
      map(response => ({
        success: response.success,
        message: response.message || 'Verified'
      }))
    );
  }

  /**
   * Resend OTP (legacy method for store)
   */
  resendOtp(businessId: string): Observable<{ success: boolean }> {
    return this.http.post<ApiResponse<void>>(`${this.apiUrl}/business/${businessId}/resend-otp`, {}).pipe(
      map(response => ({ success: response.success }))
    );
  }

  /**
   * Get list of businesses (admin)
   */
  getList(params: BusinessListParams): Observable<PaginatedResponse<Business>> {
    let httpParams = new HttpParams();
    if (params.page) httpParams = httpParams.set('page', params.page.toString());
    if (params.page_size) httpParams = httpParams.set('limit', params.page_size.toString());
    if (params.status) httpParams = httpParams.set('status', params.status);
    if (params.domain) httpParams = httpParams.set('domain', params.domain);
    if (params.city) httpParams = httpParams.set('city', params.city);
    if (params.search) httpParams = httpParams.set('search', params.search);
    
    return this.http.get<ApiResponse<{ businesses: Business[]; pagination: { total: number; page: number; limit: number } }>>(`${this.apiUrl}/admin/businesses`, { params: httpParams }).pipe(
      map(response => ({
        items: response.data.businesses,
        total: response.data.pagination.total,
        page: response.data.pagination.page,
        page_size: response.data.pagination.limit
      }))
    );
  }

  /**
   * Get business by ID (admin)
   */
  getById(businessId: string): Observable<Business> {
    return this.http.get<ApiResponse<{ business: Business }>>(`${this.apiUrl}/business/${businessId}`).pipe(
      map(response => response.data.business)
    );
  }

  /**
   * Update business (admin)
   */
  update(businessId: string, request: UpdateBusinessRequest): Observable<Business> {
    return this.http.put<ApiResponse<{ business: Business }>>(`${this.apiUrl}/business/${businessId}`, request).pipe(
      map(response => response.data.business)
    );
  }

  /**
   * Delete business (admin)
   */
  deleteBusiness(businessId: string): Observable<void> {
    return this.http.delete<ApiResponse<void>>(`${this.apiUrl}/business/${businessId}`).pipe(
      map(() => void 0)
    );
  }

  /**
   * Change business status (admin)
   */
  changeStatus(businessId: string, request: ChangeStatusRequest): Observable<{ new_status: string; message: string }> {
    return this.http.post<ApiResponse<{ business: Business }>>(`${this.apiUrl}/admin/businesses/${businessId}/status`, request).pipe(
      map(response => ({
        new_status: response.data.business.status,
        message: response.message || 'Status updated'
      }))
    );
  }

  /**
   * Get tools for a business (admin)
   */
  getTools(businessId: string): Observable<BusinessToolConfig> {
    return this.http.get<ApiResponse<BusinessToolConfig>>(`${this.apiUrl}/business/${businessId}/tools`).pipe(
      map(response => response.data)
    );
  }

  /**
   * Update tools for a business (admin)
   */
  updateTools(businessId: string, request: UpdateToolsRequest): Observable<BusinessToolConfig> {
    return this.http.post<ApiResponse<BusinessToolConfig>>(`${this.apiUrl}/business/${businessId}/tools`, request).pipe(
      map(response => response.data)
    );
  }
}
