/**
 * Business Store
 * Signal-based state management for business data
 */

import { Injectable, inject, signal, computed } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { catchError, finalize, tap } from 'rxjs/operators';
import { of } from 'rxjs';
import { BusinessService, ToastService } from '../services';
import {
  Business,
  BusinessStatus,
  BusinessToolConfig,
  RegisterBusinessRequest,
  VerifyOtpRequest,
  UpdateBusinessRequest,
  ChangeStatusRequest,
  UpdateToolsRequest,
  BusinessListParams,
  PaginatedResponse,
} from '../models';

// ============================================================================
// State Interface
// ============================================================================

export interface BusinessState {
  // List state
  businesses: Business[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
  
  // Single business state
  selectedBusiness: Business | null;
  selectedBusinessTools: BusinessToolConfig | null;
  
  // Registration flow state
  registrationBusinessId: string | null;
  registrationStep: 'form' | 'otp' | 'complete' | null;
  otpSentTo: string | null;
  
  // Loading states
  isLoading: boolean;
  isLoadingList: boolean;
  isLoadingTools: boolean;
  isSaving: boolean;
  
  // Error state
  error: string | null;
  
  // Filters
  filters: BusinessListParams;
}

const initialState: BusinessState = {
  businesses: [],
  totalCount: 0,
  currentPage: 1,
  pageSize: 10,
  selectedBusiness: null,
  selectedBusinessTools: null,
  registrationBusinessId: null,
  registrationStep: null,
  otpSentTo: null,
  isLoading: false,
  isLoadingList: false,
  isLoadingTools: false,
  isSaving: false,
  error: null,
  filters: {},
};

// ============================================================================
// Store
// ============================================================================

@Injectable({
  providedIn: 'root'
})
export class BusinessStore {
  private readonly businessService = inject(BusinessService);
  private readonly toast = inject(ToastService);
  
  // ============================================================================
  // State Signals
  // ============================================================================
  
  private readonly _state = signal<BusinessState>(initialState);
  
  // Computed selectors
  readonly state = computed(() => this._state());
  readonly businesses = computed(() => this._state().businesses);
  readonly totalCount = computed(() => this._state().totalCount);
  readonly currentPage = computed(() => this._state().currentPage);
  readonly pageSize = computed(() => this._state().pageSize);
  readonly selectedBusiness = computed(() => this._state().selectedBusiness);
  readonly selectedBusinessTools = computed(() => this._state().selectedBusinessTools);
  readonly registrationBusinessId = computed(() => this._state().registrationBusinessId);
  readonly registrationStep = computed(() => this._state().registrationStep);
  readonly otpSentTo = computed(() => this._state().otpSentTo);
  readonly isLoading = computed(() => this._state().isLoading);
  readonly isLoadingList = computed(() => this._state().isLoadingList);
  readonly isLoadingTools = computed(() => this._state().isLoadingTools);
  readonly isSaving = computed(() => this._state().isSaving);
  readonly error = computed(() => this._state().error);
  readonly filters = computed(() => this._state().filters);
  
  // Derived selectors
  readonly totalPages = computed(() => 
    Math.ceil(this._state().totalCount / this._state().pageSize)
  );
  
  readonly hasNextPage = computed(() => 
    this._state().currentPage < this.totalPages()
  );
  
  readonly hasPreviousPage = computed(() => 
    this._state().currentPage > 1
  );
  
  readonly businessesByStatus = computed(() => {
    const businesses = this._state().businesses;
    return {
      draft: businesses.filter(b => b.status === BusinessStatus.DRAFT),
      pending: businesses.filter(b => b.status === BusinessStatus.PENDING),
      verified: businesses.filter(b => b.status === BusinessStatus.VERIFIED),
      live: businesses.filter(b => b.status === BusinessStatus.LIVE),
      suspended: businesses.filter(b => b.status === BusinessStatus.SUSPENDED),
    };
  });
  
  readonly pendingCount = computed(() => 
    this.businessesByStatus().pending.length
  );
  
  // Observable for effects
  readonly state$ = toObservable(this._state);
  
  // ============================================================================
  // State Updaters
  // ============================================================================
  
  private updateState(partial: Partial<BusinessState>): void {
    this._state.update(state => ({ ...state, ...partial }));
  }
  
  private setLoading(isLoading: boolean): void {
    this.updateState({ isLoading });
  }
  
  private setError(error: string | null): void {
    this.updateState({ error });
  }
  
  // ============================================================================
  // Actions - Registration Flow
  // ============================================================================
  
  /**
   * Start business registration
   */
  register(request: RegisterBusinessRequest): void {
    this.updateState({ isSaving: true, error: null });
    
    this.businessService.register(request).pipe(
      tap(response => {
        this.updateState({
          registrationBusinessId: response.business_id,
          registrationStep: 'otp',
          otpSentTo: response.otp_sent_to,
        });
        this.toast.success({
          title: 'OTP Sent',
          message: `Verification code sent to ${response.otp_sent_to}`,
        });
      }),
      catchError(error => {
        this.updateState({ error: error.message });
        this.toast.error({
          title: 'Registration Failed',
          message: error.message,
        });
        return of(null);
      }),
      finalize(() => this.updateState({ isSaving: false }))
    ).subscribe();
  }
  
  /**
   * Verify OTP
   */
  verifyOtp(otp: string): void {
    const businessId = this._state().registrationBusinessId;
    if (!businessId) {
      this.toast.error('No registration in progress');
      return;
    }
    
    this.updateState({ isSaving: true, error: null });
    
    const request: VerifyOtpRequest = { business_id: businessId, otp };
    
    this.businessService.verifyOtp(request).pipe(
      tap(response => {
        if (response.success) {
          this.updateState({ registrationStep: 'complete' });
          this.toast.success({
            title: 'Verified!',
            message: 'Your WhatsApp number has been verified.',
          });
        } else {
          this.updateState({ error: response.message });
          this.toast.error({
            title: 'Verification Failed',
            message: response.message,
          });
        }
      }),
      catchError(error => {
        this.updateState({ error: error.message });
        this.toast.error({
          title: 'Verification Failed',
          message: error.message,
        });
        return of(null);
      }),
      finalize(() => this.updateState({ isSaving: false }))
    ).subscribe();
  }
  
  /**
   * Resend OTP
   */
  resendOtp(): void {
    const businessId = this._state().registrationBusinessId;
    if (!businessId) {
      this.toast.error('No registration in progress');
      return;
    }
    
    this.updateState({ isSaving: true });
    
    this.businessService.resendOtp(businessId).pipe(
      tap(response => {
        if (response.success) {
          this.toast.success('OTP resent successfully');
        }
      }),
      catchError(error => {
        this.toast.error({
          title: 'Failed to resend OTP',
          message: error.message,
        });
        return of(null);
      }),
      finalize(() => this.updateState({ isSaving: false }))
    ).subscribe();
  }
  
  /**
   * Reset registration flow
   */
  resetRegistration(): void {
    this.updateState({
      registrationBusinessId: null,
      registrationStep: null,
      otpSentTo: null,
      error: null,
    });
  }
  
  // ============================================================================
  // Actions - Business List
  // ============================================================================
  
  /**
   * Load businesses with filters
   */
  loadBusinesses(params?: BusinessListParams): void {
    const filters = params ?? this._state().filters;
    this.updateState({ isLoadingList: true, error: null, filters });
    
    this.businessService.getList(filters).pipe(
      tap((response: PaginatedResponse<Business>) => {
        this.updateState({
          businesses: response.items,
          totalCount: response.total,
          currentPage: response.page,
          pageSize: response.page_size,
        });
      }),
      catchError(error => {
        this.updateState({ error: error.message });
        this.toast.error({
          title: 'Failed to load businesses',
          message: error.message,
        });
        return of(null);
      }),
      finalize(() => this.updateState({ isLoadingList: false }))
    ).subscribe();
  }
  
  /**
   * Change page
   */
  goToPage(page: number): void {
    this.loadBusinesses({ ...this._state().filters, page });
  }
  
  /**
   * Change page size
   */
  setPageSize(pageSize: number): void {
    this.loadBusinesses({ ...this._state().filters, page: 1, page_size: pageSize });
  }
  
  /**
   * Apply filters
   */
  applyFilters(filters: BusinessListParams): void {
    this.loadBusinesses({ ...filters, page: 1 });
  }
  
  /**
   * Clear filters
   */
  clearFilters(): void {
    this.loadBusinesses({ page: 1, page_size: this._state().pageSize });
  }
  
  // ============================================================================
  // Actions - Single Business
  // ============================================================================
  
  /**
   * Load single business by ID
   */
  loadBusiness(businessId: string): void {
    this.updateState({ isLoading: true, error: null, selectedBusiness: null });
    
    this.businessService.getById(businessId).pipe(
      tap(business => {
        this.updateState({ selectedBusiness: business });
      }),
      catchError(error => {
        this.updateState({ error: error.message });
        this.toast.error({
          title: 'Failed to load business',
          message: error.message,
        });
        return of(null);
      }),
      finalize(() => this.updateState({ isLoading: false }))
    ).subscribe();
  }
  
  /**
   * Update business profile
   */
  updateBusiness(businessId: string, request: UpdateBusinessRequest): void {
    this.updateState({ isSaving: true, error: null });
    
    this.businessService.update(businessId, request).pipe(
      tap(business => {
        this.updateState({ selectedBusiness: business });
        // Update in list if present
        this._state.update(state => ({
          ...state,
          businesses: state.businesses.map(b => 
            b.business_id === businessId ? business : b
          ),
        }));
        this.toast.success('Business updated successfully');
      }),
      catchError(error => {
        this.updateState({ error: error.message });
        this.toast.error({
          title: 'Failed to update business',
          message: error.message,
        });
        return of(null);
      }),
      finalize(() => this.updateState({ isSaving: false }))
    ).subscribe();
  }
  
  /**
   * Delete business
   */
  deleteBusiness(businessId: string): void {
    this.updateState({ isSaving: true, error: null });
    
    this.businessService.deleteBusiness(businessId).pipe(
      tap(() => {
        // Remove from list
        this._state.update(state => ({
          ...state,
          businesses: state.businesses.filter(b => b.business_id !== businessId),
          totalCount: state.totalCount - 1,
          selectedBusiness: state.selectedBusiness?.business_id === businessId 
            ? null 
            : state.selectedBusiness,
        }));
        this.toast.success('Business deleted successfully');
      }),
      catchError(error => {
        this.updateState({ error: error.message });
        this.toast.error({
          title: 'Failed to delete business',
          message: error.message,
        });
        return of(null);
      }),
      finalize(() => this.updateState({ isSaving: false }))
    ).subscribe();
  }
  
  /**
   * Change business status
   */
  changeStatus(businessId: string, request: ChangeStatusRequest): void {
    this.updateState({ isSaving: true, error: null });
    
    this.businessService.changeStatus(businessId, request).pipe(
      tap(response => {
        const newStatus = response.new_status as BusinessStatus;
        // Update selected business
        if (this._state().selectedBusiness?.business_id === businessId) {
          this._state.update(state => ({
            ...state,
            selectedBusiness: state.selectedBusiness 
              ? { ...state.selectedBusiness, status: newStatus }
              : null,
          }));
        }
        // Update in list
        this._state.update(state => ({
          ...state,
          businesses: state.businesses.map(b => 
            b.business_id === businessId 
              ? { ...b, status: newStatus }
              : b
          ),
        }));
        this.toast.success(response.message);
      }),
      catchError(error => {
        this.updateState({ error: error.message });
        this.toast.error({
          title: 'Failed to change status',
          message: error.message,
        });
        return of(null);
      }),
      finalize(() => this.updateState({ isSaving: false }))
    ).subscribe();
  }
  
  /**
   * Clear selected business
   */
  clearSelectedBusiness(): void {
    this.updateState({ selectedBusiness: null, selectedBusinessTools: null });
  }
  
  // ============================================================================
  // Actions - Tools
  // ============================================================================
  
  /**
   * Load tools for a business
   */
  loadTools(businessId: string): void {
    this.updateState({ isLoadingTools: true, error: null });
    
    this.businessService.getTools(businessId).pipe(
      tap(tools => {
        this.updateState({ selectedBusinessTools: tools });
      }),
      catchError(error => {
        this.updateState({ error: error.message });
        this.toast.error({
          title: 'Failed to load tools',
          message: error.message,
        });
        return of(null);
      }),
      finalize(() => this.updateState({ isLoadingTools: false }))
    ).subscribe();
  }
  
  /**
   * Update tools configuration
   */
  updateTools(businessId: string, request: UpdateToolsRequest): void {
    this.updateState({ isSaving: true, error: null });
    
    this.businessService.updateTools(businessId, request).pipe(
      tap(tools => {
        this.updateState({ selectedBusinessTools: tools });
        this.toast.success('Tools updated successfully');
      }),
      catchError(error => {
        this.updateState({ error: error.message });
        this.toast.error({
          title: 'Failed to update tools',
          message: error.message,
        });
        return of(null);
      }),
      finalize(() => this.updateState({ isSaving: false }))
    ).subscribe();
  }
}
