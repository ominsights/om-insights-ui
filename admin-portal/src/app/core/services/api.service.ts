/**
 * Base API Service
 * Centralized HTTP client with interceptors, error handling, and retry logic
 */

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, throwError, timer } from 'rxjs';
import { catchError, retry, timeout } from 'rxjs/operators';
import { getEnvironment } from '@core/config/environment';
import { ApiError } from '@core/models';

export interface RequestOptions {
  headers?: HttpHeaders | { [header: string]: string | string[] };
  params?: HttpParams | { [param: string]: string | string[] };
  timeout?: number;
  retries?: number;
  retryDelay?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly env = getEnvironment();
  
  private get baseUrl(): string {
    return this.env.apiBaseUrl;
  }
  
  private get defaultTimeout(): number {
    return this.env.timeouts.default;
  }
  
  /**
   * GET request
   */
  get<T>(endpoint: string, options?: RequestOptions): Observable<T> {
    return this.request<T>('GET', endpoint, null, options);
  }
  
  /**
   * POST request
   */
  post<T>(endpoint: string, body: unknown, options?: RequestOptions): Observable<T> {
    return this.request<T>('POST', endpoint, body, options);
  }
  
  /**
   * PUT request
   */
  put<T>(endpoint: string, body: unknown, options?: RequestOptions): Observable<T> {
    return this.request<T>('PUT', endpoint, body, options);
  }
  
  /**
   * PATCH request
   */
  patch<T>(endpoint: string, body: unknown, options?: RequestOptions): Observable<T> {
    return this.request<T>('PATCH', endpoint, body, options);
  }
  
  /**
   * DELETE request
   */
  delete<T>(endpoint: string, options?: RequestOptions): Observable<T> {
    return this.request<T>('DELETE', endpoint, null, options);
  }
  
  /**
   * Core request method
   */
  private request<T>(
    method: string,
    endpoint: string,
    body: unknown,
    options?: RequestOptions
  ): Observable<T> {
    const url = this.buildUrl(endpoint);
    const httpOptions = this.buildHttpOptions(options);
    const requestTimeout = options?.timeout ?? this.defaultTimeout;
    const retries = options?.retries ?? 0;
    const retryDelay = options?.retryDelay ?? 1000;
    
    let request$: Observable<T>;
    
    switch (method) {
      case 'GET':
        request$ = this.http.get<T>(url, httpOptions);
        break;
      case 'POST':
        request$ = this.http.post<T>(url, body, httpOptions);
        break;
      case 'PUT':
        request$ = this.http.put<T>(url, body, httpOptions);
        break;
      case 'PATCH':
        request$ = this.http.patch<T>(url, body, httpOptions);
        break;
      case 'DELETE':
        request$ = this.http.delete<T>(url, httpOptions);
        break;
      default:
        throw new Error(`Unsupported HTTP method: ${method}`);
    }
    
    return request$.pipe(
      timeout(requestTimeout),
      retry({
        count: retries,
        delay: (error, retryCount) => {
          // Only retry on network errors or 5xx
          if (error instanceof HttpErrorResponse) {
            if (error.status >= 500 || error.status === 0) {
              console.warn(`Retrying request (${retryCount}/${retries})...`);
              return timer(retryDelay * retryCount);
            }
          }
          return throwError(() => error);
        }
      }),
      catchError(error => this.handleError(error))
    );
  }
  
  /**
   * Build full URL from endpoint
   */
  private buildUrl(endpoint: string): string {
    // If endpoint is already a full URL, return as-is
    if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
      return endpoint;
    }
    
    // Ensure endpoint starts with /
    const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    return `${this.baseUrl}${normalizedEndpoint}`;
  }
  
  /**
   * Build HTTP options
   */
  private buildHttpOptions(options?: RequestOptions): {
    headers?: HttpHeaders;
    params?: HttpParams;
  } {
    const httpOptions: { headers?: HttpHeaders; params?: HttpParams } = {};
    
    // Build headers
    let headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    });
    
    if (options?.headers) {
      if (options.headers instanceof HttpHeaders) {
        options.headers.keys().forEach(key => {
          const value = (options.headers as HttpHeaders).get(key);
          if (value) {
            headers = headers.set(key, value);
          }
        });
      } else {
        Object.entries(options.headers).forEach(([key, value]) => {
          headers = headers.set(key, value);
        });
      }
    }
    
    httpOptions.headers = headers;
    
    // Build params
    if (options?.params) {
      if (options.params instanceof HttpParams) {
        httpOptions.params = options.params;
      } else {
        let params = new HttpParams();
        Object.entries(options.params).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== '') {
            params = params.set(key, String(value));
          }
        });
        httpOptions.params = params;
      }
    }
    
    return httpOptions;
  }
  
  /**
   * Handle HTTP errors
   */
  private handleError(error: HttpErrorResponse): Observable<never> {
    let apiError: ApiError;
    
    if (error.error instanceof ErrorEvent) {
      // Client-side error
      apiError = {
        success: false,
        error_code: 'CLIENT_ERROR',
        message: error.error.message || 'A client-side error occurred',
        timestamp: new Date().toISOString(),
      };
    } else if (error.status === 0) {
      // Network error
      apiError = {
        success: false,
        error_code: 'NETWORK_ERROR',
        message: 'Unable to connect to the server. Please check your internet connection.',
        timestamp: new Date().toISOString(),
      };
    } else if (error.error && typeof error.error === 'object' && 'error_code' in error.error) {
      // Server returned structured error
      apiError = error.error as ApiError;
    } else {
      // Generic server error
      apiError = {
        success: false,
        error_code: `HTTP_${error.status}`,
        message: this.getErrorMessage(error.status, error.message),
        timestamp: new Date().toISOString(),
      };
    }
    
    console.error('API Error:', apiError);
    return throwError(() => apiError);
  }
  
  /**
   * Get user-friendly error message based on status code
   */
  private getErrorMessage(status: number, defaultMessage: string): string {
    const messages: Record<number, string> = {
      400: 'Invalid request. Please check your input.',
      401: 'You are not authorized. Please log in again.',
      403: 'You do not have permission to perform this action.',
      404: 'The requested resource was not found.',
      409: 'A conflict occurred. The resource may already exist.',
      422: 'Validation failed. Please check your input.',
      429: 'Too many requests. Please try again later.',
      500: 'An internal server error occurred. Please try again.',
      502: 'The server is temporarily unavailable. Please try again.',
      503: 'The service is temporarily unavailable. Please try again.',
      504: 'The request timed out. Please try again.',
    };
    
    return messages[status] || defaultMessage || 'An unexpected error occurred.';
  }
}
