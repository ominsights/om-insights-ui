/**
 * Authentication Service
 * Core auth state owner for public login/register/OTP, token refresh, logout,
 * and cross-tab auth sync. Calls Business Service `/auth/*` endpoints and owns
 * `ominsights_auth` browser storage; route guards and layouts read its signals.
 */

import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, Subject, throwError, of } from 'rxjs';
import { tap, map, catchError } from 'rxjs/operators';
import { User, UserRole, LoginRequest, RegisterRequest, AuthResponse } from '@core/models/user.model';
import { ApiResponse, AuthData, RefreshData, OtpData } from '@core/models/api.model';
import { AUTH_CHANNEL, AUTH_EVENT_KEY, AUTH_STORAGE_KEY } from '@core/constants/storage.constants';
import { environment } from '@env';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiUrl = environment.apiUrl;
  
  // Reactive state
  private readonly _currentUser = signal<User | null>(null);
  private readonly _isLoading = signal(false);
  private readonly _token = signal<string | null>(null);
  private readonly _refreshToken = signal<string | null>(null);
  private readonly _authEpoch = signal(0);
  private readonly authEpochSubject = new Subject<number>();
  private readonly instanceId = Math.random().toString(36).slice(2);
  private broadcastChannel?: BroadcastChannel;
  
  // Public computed signals
  readonly currentUser = this._currentUser.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isAuthenticated = computed(() => !!this._currentUser());
  readonly isBusinessOwner = computed(() => this._currentUser()?.role === UserRole.BUSINESS_OWNER);
  readonly isAdmin = computed(() => 
    this._currentUser()?.role === UserRole.ADMIN || 
    this._currentUser()?.role === UserRole.SUPER_ADMIN
  );
  readonly authEpoch$ = this.authEpochSubject.asObservable();
  
  constructor() {
    this.loadFromStorage();
    this.setupCrossTabAuthSync();
  }
  
  /**
   * Login with email and password
   */
  login(credentials: LoginRequest): Observable<AuthResponse> {
    this._isLoading.set(true);
    
    return this.http.post<ApiResponse<AuthData>>(`${this.apiUrl}/auth/login`, credentials).pipe(
      tap(response => {
        if (response.success && response.data) {
          this._currentUser.set(this.normalizeUser(response.data.user as User & { user_id?: string }));
          this._token.set(response.data.access_token);
          this._refreshToken.set(response.data.refresh_token);
          this.saveToStorage(response.data);
          this.bumpAuthEpoch('login', true);
        }
        this._isLoading.set(false);
      }),
      map(response => ({
        success: response.success,
        user: this.normalizeUser(response.data?.user as User & { user_id?: string }) as User,
        token: response.data?.access_token || '',
        message: response.message
      })),
      catchError((error: HttpErrorResponse) => {
        this._isLoading.set(false);
        return of(this.handleAuthError(error));
      })
    );
  }
  
  /**
   * Register new user account
   */
  register(data: RegisterRequest): Observable<AuthResponse> {
    this._isLoading.set(true);
    
    // Format phone number with country code if not present
    const payload = {
      ...data,
      phone: data.phone.startsWith('+') ? data.phone : `+91${data.phone}`
    };
    
    return this.http.post<ApiResponse<AuthData>>(`${this.apiUrl}/auth/register`, payload).pipe(
      tap(response => {
        if (response.success && response.data) {
          this._currentUser.set(this.normalizeUser(response.data.user as User & { user_id?: string }));
          this._token.set(response.data.access_token);
          this._refreshToken.set(response.data.refresh_token);
          this.saveToStorage(response.data);
          this.bumpAuthEpoch('register', true);
        }
        this._isLoading.set(false);
      }),
      map(response => ({
        success: response.success,
        user: this.normalizeUser(response.data?.user as User & { user_id?: string }) as User,
        token: response.data?.access_token || '',
        message: response.message
      })),
      catchError((error: HttpErrorResponse) => {
        this._isLoading.set(false);
        return of(this.handleAuthError(error));
      })
    );
  }
  
  /**
   * Verify email OTP
   */
  verifyOtp(email: string, otp: string): Observable<ApiResponse<{ user: User }>> {
    const epochAtStart = this.getAuthEpoch();
    return this.http.post<ApiResponse<{ user: User }>>(`${this.apiUrl}/auth/verify-otp`, {
      email,
      otp
    }).pipe(
      tap(response => {
        if (response.success && response.data?.user && this.getAuthEpoch() === epochAtStart) {
          // Update user verification status
          const currentUser = this._currentUser();
          if (currentUser) {
            this._currentUser.set({ ...currentUser, is_verified: true });
            this.updateStorageUser({ ...currentUser, is_verified: true });
            this.bumpAuthEpoch('user_updated', true);
          }
        }
      })
    );
  }
  
  /**
   * Resend email OTP
   */
  resendOtp(email: string, purpose: string = 'email_verification'): Observable<ApiResponse<OtpData>> {
    return this.http.post<ApiResponse<OtpData>>(`${this.apiUrl}/auth/resend-otp`, {
      email,
      purpose
    });
  }

  /**
   * Refresh access token
   */
  refreshToken(): Observable<void> {
    const refreshToken = this._refreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token'));
    }
    const epochAtStart = this.getAuthEpoch();
    
    return this.http.post<ApiResponse<RefreshData>>(`${this.apiUrl}/auth/refresh`, {
      refresh_token: refreshToken
    }).pipe(
      tap(response => {
        if (response.success && response.data && this.getAuthEpoch() === epochAtStart) {
          this._token.set(response.data.access_token);
          this.updateStorageToken(response.data.access_token);
        }
      }),
      map(() => void 0),
      catchError(error => {
        this.logout();
        return throwError(() => error);
      })
    );
  }
  
  /**
   * Logout and clear session
   */
  logout(): void {
    const refreshToken = this._refreshToken();
    
    // Call logout API to invalidate session
    if (refreshToken) {
      this.http.post(`${this.apiUrl}/auth/logout`, { refresh_token: refreshToken })
        .subscribe({
          error: () => {} // Ignore errors on logout
        });
    }
    
    this.clearLocalAuthState();
    this.bumpAuthEpoch('logout', true);
    this.router.navigate(['/login']);
  }
  
  /**
   * Get current user profile from API
   */
  getCurrentUser(): Observable<User> {
    const epochAtStart = this.getAuthEpoch();
    return this.http.get<ApiResponse<{ user: User; business?: any }>>(`${this.apiUrl}/auth/me`).pipe(
      tap(response => {
        if (response.success && response.data?.user && this.getAuthEpoch() === epochAtStart) {
          const user = this.normalizeUser(response.data.user as User & { user_id?: string });
          if (user) {
            this._currentUser.set(user);
            this.updateStorageUser(user);
            this.bumpAuthEpoch('user_loaded', true);
          }
        }
      }),
      map(response => this.normalizeUser(response.data.user as User & { user_id?: string }) as User)
    );
  }
  
  /**
   * Update user profile
   */
  updateProfile(data: { name?: string; phone?: string }): Observable<User> {
    const epochAtStart = this.getAuthEpoch();
    return this.http.put<ApiResponse<{ user: User }>>(`${this.apiUrl}/auth/profile`, data).pipe(
      tap(response => {
        if (response.success && response.data?.user && this.getAuthEpoch() === epochAtStart) {
          const user = this.normalizeUser(response.data.user as User & { user_id?: string });
          if (user) {
            this._currentUser.set(user);
            this.updateStorageUser(user);
            this.bumpAuthEpoch('user_updated', true);
          }
        }
      }),
      map(response => this.normalizeUser(response.data.user as User & { user_id?: string }) as User)
    );
  }
  
  /**
   * Change password
   */
  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http.post<ApiResponse<void>>(`${this.apiUrl}/auth/change-password`, {
      current_password: currentPassword,
      new_password: newPassword
    }).pipe(
      map(() => void 0)
    );
  }

  /**
   * Delete current account and clear local auth state.
   */
  deleteAccount(): Observable<void> {
    return this.http.delete<ApiResponse<null>>(`${this.apiUrl}/auth/me`).pipe(
      tap(() => {
        this.clearLocalAuthState();
        this.bumpAuthEpoch('account_deleted', true);
        this.router.navigate(['/login']);
      }),
      map(() => void 0)
    );
  }
  
  /**
   * Get current auth token
   */
  getToken(): string | null {
    return this._token();
  }

  getAuthEpoch(): number {
    return this._authEpoch();
  }
  
  /**
   * Update user's business ID after registration
   */
  updateUserBusiness(businessId: string): void {
    const user = this._currentUser();
    if (user) {
      const updatedUser = { ...user, business_id: businessId };
      this._currentUser.set(updatedUser);
      this.updateStorageUser(updatedUser);
      this.bumpAuthEpoch('business_scope_updated', true);
    }
  }

  /**
   * Update tokens after business registration
   * Called when business service receives new tokens with business_id claim
   */
  updateTokens(accessToken: string, refreshToken: string, businessId?: string): void {
    this._token.set(accessToken);
    this._refreshToken.set(refreshToken);

    const user = this._currentUser();
    if (businessId && user && user.business_id !== businessId) {
      this._currentUser.set({ ...user, business_id: businessId });
    }
    
    // Update storage
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        data.access_token = accessToken;
        data.refresh_token = refreshToken;
        if (businessId && data.user) {
          data.user.business_id = businessId;
        }
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data));
      }
    } catch {
      // Ignore errors
    }
    
    this.bumpAuthEpoch('tokens_updated', true);
  }

  /**
   * Reload auth state from localStorage
   * Useful after external token updates
   */
  reloadFromStorage(): void {
    this.loadFromStorage();
    this.bumpAuthEpoch('storage_reloaded', false);
  }
  
  /**
   * Load auth state from localStorage
   */
  private loadFromStorage(): void {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        this._currentUser.set(this.normalizeUser(data.user));
        this._token.set(data.access_token);
        this._refreshToken.set(data.refresh_token);
      } else {
        this._currentUser.set(null);
        this._token.set(null);
        this._refreshToken.set(null);
      }
    } catch {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      this._currentUser.set(null);
      this._token.set(null);
      this._refreshToken.set(null);
    }
  }
  
  /**
   * Save auth state to localStorage
   */
  private saveToStorage(data: AuthData): void {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
      user: this.normalizeUser(data.user as User & { user_id?: string }),
      access_token: data.access_token,
      refresh_token: data.refresh_token
    }));
  }
  
  /**
   * Update stored user data
   */
  private updateStorageUser(user: User): void {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        data.user = this.normalizeUser(user);
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data));
      }
    } catch {
      // Ignore errors
    }
  }
  
  /**
   * Update stored access token
   */
  private updateStorageToken(token: string): void {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        data.access_token = token;
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data));
      }
    } catch {
      // Ignore errors
    }
  }

  private clearLocalAuthState(): void {
    this._currentUser.set(null);
    this._token.set(null);
    this._refreshToken.set(null);
    localStorage.removeItem(AUTH_STORAGE_KEY);
    this.clearUiSessionArtifacts();
  }

  private setupCrossTabAuthSync(): void {
    if (typeof window === 'undefined') {
      return;
    }

    try {
      this.broadcastChannel = new BroadcastChannel(AUTH_CHANNEL);
      this.broadcastChannel.onmessage = (event) => this.handleExternalAuthEvent(event.data);
    } catch {
      this.broadcastChannel = undefined;
    }

    window.addEventListener('storage', (event) => {
      if (event.key !== AUTH_EVENT_KEY || !event.newValue) {
        return;
      }
      try {
        this.handleExternalAuthEvent(JSON.parse(event.newValue));
      } catch {
        // Ignore malformed cross-tab payloads.
      }
    });
  }

  private handleExternalAuthEvent(event: any): void {
    if (!event || event.source === this.instanceId) {
      return;
    }

    if (event.type === 'logout' || event.type === 'account_deleted') {
      this.clearLocalAuthState();
      this.bumpAuthEpoch('external_logout', false);
      this.router.navigate(['/login']);
      return;
    }

    if (event.type === 'login' || event.type === 'register' || event.type === 'business_scope_updated' ||
        event.type === 'tokens_updated' || event.type === 'user_updated' || event.type === 'user_loaded') {
      this.loadFromStorage();
      this.bumpAuthEpoch('external_auth_updated', false);
    }
  }

  private bumpAuthEpoch(reason: string, broadcast: boolean): void {
    this._authEpoch.update(epoch => epoch + 1);
    const epoch = this._authEpoch();
    this.authEpochSubject.next(epoch);

    if (!broadcast || typeof window === 'undefined') {
      return;
    }

    const event = {
      source: this.instanceId,
      type: reason,
      epoch,
      timestamp: Date.now()
    };

    try {
      this.broadcastChannel?.postMessage(event);
    } catch {
      // BroadcastChannel is best-effort only.
    }

    try {
      localStorage.setItem(AUTH_EVENT_KEY, JSON.stringify(event));
    } catch {
      // Storage event fallback is best-effort only.
    }
  }

  private clearUiSessionArtifacts(): void {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && (key === 'om_chat_sessions' || key.startsWith('om_chat_sessions:'))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(key => localStorage.removeItem(key));
    } catch {
      // Ignore storage access issues during logout cleanup
    }

    try {
      sessionStorage.removeItem('om_selected_tool');
    } catch {
      // Ignore storage access issues during logout cleanup
    }
  }

  private normalizeUser(user: (User & { user_id?: string }) | null | undefined): User | null {
    if (!user) {
      return null;
    }

    return {
      ...user,
      id: user.id || user.user_id || ''
    };
  }
  
  /**
   * Handle auth errors and return appropriate response
   */
  private handleAuthError(error: HttpErrorResponse): AuthResponse {
    let message = 'An error occurred. Please try again.';
    
    // Handle 422 Validation Errors (FastAPI format)
    if (error.status === 422 && error.error?.detail) {
      const details = error.error.detail;
      if (Array.isArray(details) && details.length > 0) {
        // Extract validation messages
        const messages = details.map((d: any) => {
          const field = d.loc?.[d.loc.length - 1] || 'field';
          const msg = d.msg || 'Invalid value';
          return `${field}: ${msg}`;
        });
        message = messages.join('. ');
      } else if (typeof details === 'string') {
        message = details;
      }
      return { success: false, user: null as any, token: '', message };
    }
    
    const apiError = error.error as ApiResponse<any>;
    
    if (apiError?.error?.code) {
      switch (apiError.error.code) {
        case 'INVALID_CREDENTIALS':
          message = 'Invalid email or password';
          break;
        case 'EMAIL_EXISTS':
          message = 'An account with this email already exists';
          break;
        case 'PHONE_EXISTS':
          message = 'An account with this phone number already exists';
          break;
        case 'ACCOUNT_SUSPENDED':
          message = 'Your account has been suspended. Contact support.';
          break;
        case 'ACCOUNT_NOT_VERIFIED':
          message = 'Please verify your phone number first';
          break;
        default:
          message = apiError.error.message || message;
      }
    } else if (apiError?.message) {
      message = apiError.message;
    } else if (error.error?.detail) {
      // Fallback for other FastAPI error formats
      message = typeof error.error.detail === 'string' 
        ? error.error.detail 
        : JSON.stringify(error.error.detail);
    }
    
    return {
      success: false,
      user: null as any,
      token: '',
      message
    };
  }
}
