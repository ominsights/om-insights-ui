/**
 * Authentication Service
 * Handles login, register, logout, and session management
 */

import { Injectable, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of, throwError, delay, tap } from 'rxjs';
import { User, UserRole, LoginRequest, RegisterRequest, AuthResponse } from '../models/user.model';

const STORAGE_KEY = 'ominsights_auth';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly router = inject(Router);
  
  // Reactive state
  private readonly _currentUser = signal<User | null>(null);
  private readonly _isLoading = signal(false);
  private readonly _token = signal<string | null>(null);
  
  // Public computed signals
  readonly currentUser = this._currentUser.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isAuthenticated = computed(() => !!this._currentUser());
  readonly isBusinessOwner = computed(() => this._currentUser()?.role === UserRole.BUSINESS_OWNER);
  readonly isAdmin = computed(() => 
    this._currentUser()?.role === UserRole.ADMIN || 
    this._currentUser()?.role === UserRole.SUPER_ADMIN
  );
  
  constructor() {
    this.loadFromStorage();
  }
  
  /**
   * Login with email and password
   */
  login(credentials: LoginRequest): Observable<AuthResponse> {
    this._isLoading.set(true);
    
    // Mock authentication - replace with real API call
    return of(this.mockLogin(credentials)).pipe(
      delay(1000),
      tap(response => {
        if (response.success) {
          this._currentUser.set(response.user);
          this._token.set(response.token);
          this.saveToStorage(response);
        }
        this._isLoading.set(false);
      })
    );
  }
  
  /**
   * Register new user account
   */
  register(data: RegisterRequest): Observable<AuthResponse> {
    this._isLoading.set(true);
    
    // Mock registration - replace with real API call
    return of(this.mockRegister(data)).pipe(
      delay(1000),
      tap(response => {
        if (response.success) {
          this._currentUser.set(response.user);
          this._token.set(response.token);
          this.saveToStorage(response);
        }
        this._isLoading.set(false);
      })
    );
  }
  
  /**
   * Logout and clear session
   */
  logout(): void {
    this._currentUser.set(null);
    this._token.set(null);
    localStorage.removeItem(STORAGE_KEY);
    this.router.navigate(['/login']);
  }
  
  /**
   * Get current auth token
   */
  getToken(): string | null {
    return this._token();
  }
  
  /**
   * Update user's business ID after registration
   */
  updateUserBusiness(businessId: string): void {
    const user = this._currentUser();
    if (user) {
      const updatedUser = { ...user, business_id: businessId };
      this._currentUser.set(updatedUser);
      this.saveToStorage({ success: true, user: updatedUser, token: this._token()! });
    }
  }
  
  /**
   * Load auth state from localStorage
   */
  private loadFromStorage(): void {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        this._currentUser.set(data.user);
        this._token.set(data.token);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }
  
  /**
   * Save auth state to localStorage
   */
  private saveToStorage(response: AuthResponse): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      user: response.user,
      token: response.token
    }));
  }
  
  /**
   * Mock login - replace with real API
   */
  private mockLogin(credentials: LoginRequest): AuthResponse {
    // Demo accounts
    const demoAccounts: Record<string, { password: string; user: User }> = {
      'owner@demo.com': {
        password: 'demo123',
        user: {
          id: 'user_001',
          email: 'owner@demo.com',
          name: 'Rahul Sharma',
          phone: '+919876543210',
          role: UserRole.BUSINESS_OWNER,
          business_id: undefined, // No business yet
          is_verified: true,
          created_at: new Date().toISOString()
        }
      },
      'admin@ominsights.in': {
        password: 'admin123',
        user: {
          id: 'admin_001',
          email: 'admin@ominsights.in',
          name: 'Admin User',
          role: UserRole.ADMIN,
          is_verified: true,
          created_at: new Date().toISOString()
        }
      }
    };
    
    const account = demoAccounts[credentials.email];
    if (account && account.password === credentials.password) {
      return {
        success: true,
        user: account.user,
        token: 'mock_token_' + Date.now(),
        message: 'Login successful'
      };
    }
    
    return {
      success: false,
      user: null as any,
      token: '',
      message: 'Invalid email or password'
    };
  }
  
  /**
   * Mock register - replace with real API
   */
  private mockRegister(data: RegisterRequest): AuthResponse {
    const newUser: User = {
      id: 'user_' + Date.now(),
      email: data.email,
      name: data.name,
      phone: data.phone,
      role: UserRole.BUSINESS_OWNER,
      is_verified: false,
      created_at: new Date().toISOString()
    };
    
    return {
      success: true,
      user: newUser,
      token: 'mock_token_' + Date.now(),
      message: 'Registration successful'
    };
  }
}
