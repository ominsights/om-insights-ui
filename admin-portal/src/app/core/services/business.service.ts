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
  domain?: string;      // e.g., 'food_beverage'
  subdomain?: string;   // e.g., 'cafe'
  category?: string;    // Legacy field, maps to subdomain
  city: string;
  area: string;
  address?: string;
  pincode?: string;
  website_url?: string;           // NEW: For AI enrichment
  google_business_url?: string;   // NEW: For AI enrichment
  whatsapp_number: string;
  phone?: string;
  email?: string;
  website?: string;               // Legacy field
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
   * Backend returns new tokens with business_id after successful registration
   * 
   * IMPORTANT: This method updates both localStorage AND returns the new tokens
   * so the caller can update the AuthService's internal state.
   */
  registerBusiness(data: BusinessRegisterRequest): Observable<{ business: Business; newTokens?: { access_token: string; refresh_token: string } }> {
    this._isLoading.set(true);

    const payload = {
      ...data,
      whatsapp_number: data.whatsapp_number.startsWith('+')
        ? data.whatsapp_number
        : `+91${data.whatsapp_number}`
    };

    console.log('Registering business with payload:', payload);

    return this.http.post<any>(`${this.apiUrl}/businesses/register`, payload).pipe(
      map(response => {
        console.log('=== BUSINESS REGISTRATION RESPONSE ===');
        console.log('Full response:', JSON.stringify(response, null, 2));

        // Extract tokens from response
        const accessToken = response?.data?.access_token || response?.access_token;
        const refreshToken = response?.data?.refresh_token || response?.refresh_token;
        const businessId = response?.data?.business_id || response?.business_id;

        console.log('Extracted access_token:', accessToken ? 'YES' : 'NO');
        console.log('Extracted refresh_token:', refreshToken ? 'YES' : 'NO');
        console.log('Extracted business_id:', businessId);

        // Update localStorage with new tokens
        if (accessToken && refreshToken) {
          console.log('Updating tokens in localStorage...');
          this.updateStoredTokens(accessToken, refreshToken, businessId);
        }

        // Build business object from response
        let business: Business = {
          business_id: businessId || 'pending',
          business_name: data.business_name,
          domain: data.domain,
          subdomain: data.subdomain,
          status: response?.data?.status || 'draft'
        } as Business;

        // If full business object is in response, use it
        if (response?.data?.business) {
          business = response.data.business;
        } else if (response?.business) {
          business = response.business;
        }

        this._currentBusiness.set(business);
        this._isLoading.set(false);

        // Return both business and new tokens so caller can update AuthService
        return {
          business,
          newTokens: accessToken && refreshToken ? { access_token: accessToken, refresh_token: refreshToken } : undefined
        };
      }),
      catchError(error => {
        console.error('Registration API error:', error);
        console.error('Error response body:', error.error);
        this._isLoading.set(false);

        // Extract meaningful error message from various FastAPI error formats
        let errorMessage = 'Registration failed';
        
        if (error.error) {
          // Log full error for debugging
          console.error('Full error.error:', JSON.stringify(error.error, null, 2));
          
          if (error.error.detail) {
            // FastAPI validation error format
            if (Array.isArray(error.error.detail)) {
              errorMessage = error.error.detail.map((e: any) => {
                const field = e.loc?.slice(1).join('.') || 'field';
                return `${field}: ${e.msg || e.message}`;
              }).join(', ');
            } else if (typeof error.error.detail === 'string') {
              errorMessage = error.error.detail;
            } else if (error.error.detail.message) {
              errorMessage = error.error.detail.message;
            }
          } else if (error.error.error?.message) {
            // { error: { code: "...", message: "..." } } format
            errorMessage = error.error.error.message;
          } else if (error.error.message) {
            errorMessage = error.error.message;
          }
        } else if (error.message) {
          errorMessage = error.message;
        }

        throw new Error(errorMessage);
      })
    );
  }

  /**
   * Update stored tokens after business registration
   * Backend returns new tokens with business_id claim
   */
  private updateStoredTokens(accessToken: string, refreshToken: string, businessId?: string): void {
    const STORAGE_KEY = 'ominsights_auth';
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        data.access_token = accessToken;
        data.refresh_token = refreshToken;
        // Also update user's business_id in storage
        if (businessId && data.user) {
          data.user.business_id = businessId;
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        console.log('Tokens and user updated in localStorage');
      }
    } catch (e) {
      console.error('Failed to update tokens:', e);
    }
  }

  /**
   * Get current user's business
   * Handles multiple response formats from backend for robustness
   */
  getMyBusiness(): Observable<Business | null> {
    this._isLoading.set(true);

    return this.http.get<any>(`${this.apiUrl}/businesses/me`).pipe(
      map(response => {
        // Handle multiple response formats:
        // Format 1: { success: true, data: { business: {...} } }
        // Format 2: { success: true, data: {...} } where data IS the business
        // Format 3: { business: {...} }
        // Format 4: Direct business object { business_id: ... }
        let business: Business | null = null;

        if (response?.data?.business) {
          business = response.data.business;
        } else if (response?.data?.business_id) {
          business = response.data;
        } else if (response?.business) {
          business = response.business;
        } else if (response?.business_id) {
          business = response;
        }

        if (business) {
          this._currentBusiness.set(business);
        }
        this._isLoading.set(false);
        return business;
      }),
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
   * Start AI enrichment for a draft business
   * Provides website URL and Google Business URL to begin crawling
   */
  startEnrichment(data: { website_url: string; google_business_url: string }): Observable<Business> {
    this._isLoading.set(true);

    return this.http.post<ApiResponse<{ business: Business }>>(`${this.apiUrl}/businesses/me/enrichment/start`, data).pipe(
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
   * Get documents for current business
   */
  getDocuments(page: number = 1, pageSize: number = 20): Observable<{
    documents: Array<{
      document_id: string;
      filename: string;
      mime_type: string;
      size_bytes: number;
      url: string;
      status: string;
      created_at: string;
    }>;
    total: number;
    page: number;
    page_size: number;
  }> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('page_size', pageSize.toString());

    return this.http.get<ApiResponse<any>>(`${this.apiUrl}/businesses/me/documents`, { params }).pipe(
      map(response => response.data)
    );
  }

  /**
   * Delete a document
   */
  deleteDocument(documentId: string): Observable<void> {
    return this.http.delete<ApiResponse<void>>(`${this.apiUrl}/businesses/me/documents/${documentId}`).pipe(
      map(() => void 0)
    );
  }

  /**
   * Get storage usage
   */
  getStorageUsage(): Observable<{ storage_used_bytes: number; documents_count: number }> {
    return this.http.get<ApiResponse<{ storage_used_bytes: number; documents_count: number }>>(`${this.apiUrl}/businesses/me/storage`).pipe(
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
