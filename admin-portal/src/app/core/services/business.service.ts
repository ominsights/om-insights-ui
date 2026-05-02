/**
 * Business Service
 * Handles business registration, profile, and analytics
 * Connected to business-service API
 */

import { Injectable, inject, signal, effect } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { catchError, finalize, map, shareReplay, takeUntil, tap } from 'rxjs/operators';
import { Business, BusinessToolConfig, Project } from '@core/models/business.model';
import {
  ApiResponse,
  RegisterBusinessRequest,
  UpdateBusinessRequest,
  ChangeStatusRequest,
  UpdateToolsRequest,
  BusinessListParams,
  PaginatedResponse
} from '@core/models/api.model';
import { DocumentSearchResponse } from '@core/models/document.model';
import { environment } from '@env';
import { IdentityScopeService, IdentityScopeSnapshot } from './identity-scope.service';

interface CacheOptions {
  forceRefresh?: boolean;
}

interface ProjectsWithDocumentsOptions extends CacheOptions {
  documentsLimit?: number;
}

interface CacheEntry<T> {
  value: T;
  fetchedAt: number;
}

type DocumentsPage = {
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
};

type StorageUsage = {
  storage_used_bytes: number;
  documents_count: number;
};

const WORKSPACE_CACHE_TTL_MS = 30_000;

export interface BusinessRegisterRequest {
  business_name: string;
  domain?: string;      // e.g., 'food_beverage'
  subdomain?: string;   // e.g., 'cafe'
  category?: string;    // Legacy field, maps to subdomain
  city: string;
  area: string;
  address?: string;
  pincode?: string;
  website_url?: string;           // For AI enrichment
  google_business_url?: string;   // For AI enrichment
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
    web: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class BusinessService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;
  private readonly identityScope = inject(IdentityScopeService);

  // Cached business data
  private readonly _currentBusiness = signal<Business | null>(null);
  private readonly _isLoading = signal(false);
  private _activeScopeKey = '';
  private readonly _documentsCache = new Map<string, CacheEntry<DocumentsPage>>();
  private _storageUsageCache: CacheEntry<StorageUsage> | null = null;
  private readonly _projectsWithDocumentsCache = new Map<string, CacheEntry<Project[]>>();
  private _businessRequest$: Observable<Business | null> | null = null;
  private readonly _documentsRequests = new Map<string, Observable<DocumentsPage>>();
  private _storageUsageRequest$: Observable<StorageUsage> | null = null;
  private readonly _projectsWithDocumentsRequests = new Map<string, Observable<Project[]>>();
  private _workspaceCacheGeneration = 0;
  private readonly workspaceInvalidatedSubject = new Subject<void>();

  readonly currentBusiness = this._currentBusiness.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly workspaceInvalidated$ = this.workspaceInvalidatedSubject.asObservable();

  constructor() {
    this._activeScopeKey = this.identityScope.scopeKey();

    effect(() => {
      const scopeKey = this.identityScope.scopeKey();
      if (scopeKey === this._activeScopeKey) {
        return;
      }

      this._activeScopeKey = scopeKey;
      this._currentBusiness.set(null);
      this.clearWorkspaceCaches();
      this._isLoading.set(false);
    }, { allowSignalWrites: true });
  }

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
    const scope = this.identityScope.capture();
    this._isLoading.set(true);

    const payload = { ...data };

    console.log('Registering business with payload:', payload);

    return this.http.post<any>(`${this.apiUrl}/businesses/register`, payload).pipe(
      map(response => {
        // Extract tokens from response
        const accessToken = response?.data?.access_token || response?.access_token;
        const refreshToken = response?.data?.refresh_token || response?.refresh_token;
        const businessId = response?.data?.business_id || response?.business_id;

        // Update localStorage with new tokens
        if (accessToken && refreshToken) {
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

        if (this.identityScope.isCurrent(scope)) {
          this._currentBusiness.set(business);
          this.clearWorkspaceCaches();
          this._isLoading.set(false);
        }

        // Return both business and new tokens so caller can update AuthService
        return {
          business,
          newTokens: accessToken && refreshToken ? { access_token: accessToken, refresh_token: refreshToken } : undefined
        };
      }),
      catchError(error => {
        console.error('Registration API error:', error);
        if (this.identityScope.isCurrent(scope)) {
          this._isLoading.set(false);
        }

        // Extract meaningful error message from various FastAPI error formats
        let errorMessage = 'Registration failed';
        
        if (error.error) {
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
  getMyBusiness(options: CacheOptions = {}): Observable<Business | null> {
    const cachedBusiness = this._currentBusiness();
    if (!options.forceRefresh && cachedBusiness) {
      return of(cachedBusiness);
    }
    if (!options.forceRefresh && this._businessRequest$) {
      return this._businessRequest$;
    }

    const scope = this.identityScope.capture();
    this._isLoading.set(true);

    const request$ = this.http.get<any>(`${this.apiUrl}/businesses/me`).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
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
        if (business && this.identityScope.isCurrent(scope)) {
          this._currentBusiness.set(business);
        }
        return business;
      }),
      catchError(error => {
        if (error.status === 404 && this.identityScope.isCurrent(scope)) {
          this._currentBusiness.set(null);
          return of(null);
        }
        return throwError(() => error);
      }),
      finalize(() => {
        if (this.identityScope.isCurrent(scope)) {
          this._isLoading.set(false);
        }
        if (this._businessRequest$ === request$) {
          this._businessRequest$ = null;
        }
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );

    this._businessRequest$ = request$;
    return request$;
  }

  /**
   * Start AI enrichment for a draft business
   * Provides website URL and Google Business URL to begin crawling
   */
  /**
   * @deprecated Enrichment flow removed in simplified registration. Business goes active immediately.
   * Kept as stub to prevent build errors in business-review component.
   */
  startEnrichment(_data: { website_url: string; google_business_url: string }): Observable<Business> {
    console.warn('startEnrichment() is deprecated — businesses are set to ACTIVE on registration.');
    return throwError(() => new Error('Enrichment flow is no longer available. Businesses are activated immediately on registration.'));
  }

  /**
   * Update current user's business
   */
  updateMyBusiness(data: Partial<Business>): Observable<Business> {
    const scope = this.identityScope.capture();
    this._isLoading.set(true);

    return this.http.put<any>(`${this.apiUrl}/businesses/me`, data).pipe(
      map(response => {
        // Handle wrapped {success, data} and unwrapped formats
        let business: Business;
        if (response?.data?.business_id) {
          business = response.data;
        } else if (response?.business_id) {
          business = response;
        } else if (response?.data) {
          business = response.data;
        } else {
          business = response;
        }
        if (this.identityScope.isCurrent(scope)) {
          this._currentBusiness.set(business);
          this.clearWorkspaceCaches();
          this._isLoading.set(false);
        }
        return business;
      }),
      catchError(error => {
        if (this.identityScope.isCurrent(scope)) {
          this._isLoading.set(false);
        }
        throw error;
      })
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
  getDocuments(page: number = 1, pageSize: number = 20, options: CacheOptions = {}): Observable<DocumentsPage> {
    const cacheKey = `${page}:${pageSize}`;
    const cached = this._documentsCache.get(cacheKey);
    if (!options.forceRefresh && this.isFresh(cached)) {
      return of(cached.value);
    }
    const inFlight = this._documentsRequests.get(cacheKey);
    if (!options.forceRefresh && inFlight) {
      return inFlight;
    }

    const scope = this.identityScope.capture();
    const cacheGeneration = this._workspaceCacheGeneration;
    let params = new HttpParams()
      .set('page', page.toString())
      .set('page_size', pageSize.toString());

    const request$ = this.http.get<ApiResponse<any>>(`${this.apiUrl}/businesses/me/documents`, { params }).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      map(response => response.data as DocumentsPage),
      tap(data => {
        if (this.canWriteWorkspace(scope, cacheGeneration)) {
          this._documentsCache.set(cacheKey, this.cacheEntry(data));
        }
      }),
      finalize(() => this._documentsRequests.delete(cacheKey)),
      shareReplay({ bufferSize: 1, refCount: true })
    );

    this._documentsRequests.set(cacheKey, request$);
    return request$;
  }

  /**
   * Search documents by filename across all projects
   */
  searchDocuments(q: string): Observable<DocumentSearchResponse> {
    return this.http.get<{ success: boolean; data: DocumentSearchResponse }>(
      `${this.apiUrl}/businesses/me/documents/search`,
      { params: { q } }
    ).pipe(
      map(res => res.data)
    );
  }

  /**
   * Delete a document
   */
  deleteDocument(documentId: string): Observable<void> {
    return this.http.delete<ApiResponse<void>>(`${this.apiUrl}/businesses/me/documents/${documentId}`).pipe(
      tap(() => this.clearWorkspaceCaches()),
      map(() => void 0)
    );
  }

  /**
   * Get parsed document content (markdown)
   */
  getDocumentParsedContent(documentId: string): Observable<{ content: string }> {
    return this.http.get<ApiResponse<{ content: string }>>(`${this.apiUrl}/businesses/me/documents/${documentId}/parsed`).pipe(
      map(response => response.data)
    );
  }

  /**
   * Upload a document
   */
  uploadDocument(file: File, projectId?: string): Observable<{ document_id: string; filename: string }> {
    const formData = new FormData();
    formData.append('file', file);
    if (projectId) {
      formData.append('project_id', projectId);
    }

    return this.http.post<ApiResponse<{ document_id: string; filename: string }>>(
      `${this.apiUrl}/businesses/me/documents`,
      formData
    ).pipe(
      tap(() => this.clearWorkspaceCaches()),
      map(response => response.data)
    );
  }

  /**
   * Get storage usage
   */
  getStorageUsage(options: CacheOptions = {}): Observable<StorageUsage> {
    if (!options.forceRefresh && this.isFresh(this._storageUsageCache)) {
      return of(this._storageUsageCache.value);
    }
    if (!options.forceRefresh && this._storageUsageRequest$) {
      return this._storageUsageRequest$;
    }

    const scope = this.identityScope.capture();
    const cacheGeneration = this._workspaceCacheGeneration;
    const request$ = this.http.get<ApiResponse<{ storage_used_bytes: number; documents_count: number }>>(`${this.apiUrl}/businesses/me/storage`).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      map(response => response.data),
      tap(data => {
        if (this.canWriteWorkspace(scope, cacheGeneration)) {
          this._storageUsageCache = this.cacheEntry(data);
        }
      }),
      finalize(() => {
        if (this._storageUsageRequest$ === request$) {
          this._storageUsageRequest$ = null;
        }
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );

    this._storageUsageRequest$ = request$;
    return request$;
  }

  // ============================================================================
  // Projects Methods
  // ============================================================================

  /**
   * Get projects with associated documents
   */
  getProjectsWithDocuments(options: ProjectsWithDocumentsOptions = {}): Observable<Project[]> {
    const cacheKey = options.documentsLimit === undefined ? '__all__' : `limit:${options.documentsLimit}`;
    const cached = this._projectsWithDocumentsCache.get(cacheKey);
    if (!options.forceRefresh && this.isFresh(cached)) {
      return of(cached.value);
    }
    const inFlight = this._projectsWithDocumentsRequests.get(cacheKey);
    if (!options.forceRefresh && inFlight) {
      return inFlight;
    }

    const scope = this.identityScope.capture();
    const cacheGeneration = this._workspaceCacheGeneration;
    let params = new HttpParams();
    if (options.documentsLimit !== undefined) {
      params = params.set('documents_limit', String(options.documentsLimit));
    }
    const request$ = this.http.get<ApiResponse<Project[]>>(`${this.apiUrl}/businesses/me/projects/with-documents`, { params }).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      map(response => response.data),
      tap(projects => {
        if (this.canWriteWorkspace(scope, cacheGeneration)) {
          this._projectsWithDocumentsCache.set(cacheKey, this.cacheEntry(projects));
        }
      }),
      finalize(() => {
        this._projectsWithDocumentsRequests.delete(cacheKey);
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );

    this._projectsWithDocumentsRequests.set(cacheKey, request$);
    return request$;
  }

  /**
   * Create a new project
   */
  createProject(name: string, description: string = '', tags: string[] = []): Observable<Project> {
    return this.http.post<ApiResponse<Project>>(`${this.apiUrl}/businesses/me/projects`, {
      name, description, tags
    }).pipe(
      tap(() => this.clearWorkspaceCaches()),
      map(response => response.data)
    );
  }

  /**
   * Delete a project
   */
  deleteProject(projectId: string): Observable<void> {
    return this.http.delete<ApiResponse<void>>(`${this.apiUrl}/businesses/me/projects/${projectId}`).pipe(
      tap(() => this.clearWorkspaceCaches()),
      map(() => void 0)
    );
  }

  /**
   * Clear cached business data
   */
  clearCache(): void {
    this._currentBusiness.set(null);
    this.clearWorkspaceCaches();
  }

  private cacheEntry<T>(value: T): CacheEntry<T> {
    return { value, fetchedAt: Date.now() };
  }

  private isFresh<T>(entry: CacheEntry<T> | null | undefined): entry is CacheEntry<T> {
    return !!entry && Date.now() - entry.fetchedAt < WORKSPACE_CACHE_TTL_MS;
  }

  private clearWorkspaceCaches(): void {
    this._workspaceCacheGeneration += 1;
    this._documentsCache.clear();
    this._documentsRequests.clear();
    this._storageUsageCache = null;
    this._storageUsageRequest$ = null;
    this._projectsWithDocumentsCache.clear();
    this._projectsWithDocumentsRequests.clear();
    this.workspaceInvalidatedSubject.next();
  }

  private canWriteWorkspace(scope: IdentityScopeSnapshot, cacheGeneration: number): boolean {
    return this.identityScope.isCurrent(scope) && this._workspaceCacheGeneration === cacheGeneration;
  }


  // ============================================================================
  // Legacy/Admin Methods (for business.store.ts compatibility)
  // ============================================================================

  /**
   * Get list of businesses (admin)
   */
  getList(params: BusinessListParams): Observable<PaginatedResponse<Business>> {
    let httpParams = new HttpParams();
    if (params.page) httpParams = httpParams.set('page', params.page.toString());
    if (params.page_size) httpParams = httpParams.set('page_size', params.page_size.toString());
    if (params.status) httpParams = httpParams.set('status', params.status);
    if (params.domain) httpParams = httpParams.set('domain', params.domain);
    if (params.city) httpParams = httpParams.set('city', params.city);
    if (params.search) httpParams = httpParams.set('search', params.search);

    return this.http.get<any>(`${this.apiUrl}/admin/businesses`, { params: httpParams }).pipe(
      map(response => {
        // Backend returns {success, data: {items, total, page, page_size, total_pages}}
        const data = response?.data || response;
        return {
          items: data.items || [],
          total: data.total || 0,
          page: data.page || 1,
          page_size: data.page_size || 20
        };
      })
    );
  }

  /**
   * Get business by ID (admin)
   */
  getById(businessId: string): Observable<Business> {
    return this.http.get<any>(`${this.apiUrl}/admin/businesses/${businessId}`).pipe(
      map(response => response?.data || response)
    );
  }

  /**
   * Update business (admin)
   */
  update(businessId: string, request: UpdateBusinessRequest): Observable<Business> {
    return this.http.put<any>(`${this.apiUrl}/admin/businesses/${businessId}`, request).pipe(
      map(response => response?.data || response)
    );
  }

  /**
   * Delete business (admin)
   */
  deleteBusiness(businessId: string): Observable<void> {
    return this.http.delete<any>(`${this.apiUrl}/admin/businesses/${businessId}`).pipe(
      map(() => void 0)
    );
  }

  /**
   * Change business status (admin)
   */
  changeStatus(businessId: string, request: ChangeStatusRequest): Observable<{ new_status: string; message: string }> {
    return this.http.post<any>(`${this.apiUrl}/admin/businesses/${businessId}/status`, request).pipe(
      map(response => {
        const data = response?.data || response;
        return {
          new_status: data.new_status || data.status,
          message: data.message || response.message || 'Status updated'
        };
      })
    );
  }

  /**
   * Get tools for a business (admin)
   */
  getTools(businessId: string): Observable<BusinessToolConfig> {
    return this.http.get<any>(`${this.apiUrl}/admin/businesses/${businessId}/tools`).pipe(
      map(response => response?.data || response)
    );
  }

  /**
   * Update tools for a business (admin)
   */
  updateTools(businessId: string, request: UpdateToolsRequest): Observable<BusinessToolConfig> {
    return this.http.post<any>(`${this.apiUrl}/admin/businesses/${businessId}/tools`, request).pipe(
      map(response => response?.data || response)
    );
  }
}
