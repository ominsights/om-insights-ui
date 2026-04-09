/**
 * Tool Service
 * Handles tool catalog and tool request operations
 * 
 * Endpoints:
 * - GET /v1/businesses/me/tool-catalog - Get available tools
 * - GET /v1/businesses/me/tool-catalog/:slug - Get tool details
 * - POST /v1/businesses/me/tool-requests - Submit tool request
 * - GET /v1/businesses/me/tool-requests - List my requests
 * - GET /v1/businesses/tool-requests/discover - Discover all requests
 * - POST /v1/businesses/tool-requests/:id/upvote - Upvote request
 * - DELETE /v1/businesses/tool-requests/:id/upvote - Remove upvote
 */

import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';
import { environment } from '@env';
import {
  Tool,
  ToolDetails,
  ToolCatalogResponse,
  ToolDetailsResponse,
  ToolRequest,
  CreateToolRequestInput,
  ToolRequestListResponse,
  ToolRequestResponse,
  UpvoteResponse,
  ToolCategory,
  CreateCustomToolInput,
  UpdateCustomToolInput
} from '@core/models/tool.model';

@Injectable({
  providedIn: 'root'
})
export class ToolService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  // Cached data
  private readonly _tools = signal<Tool[]>([]);
  private readonly _myRequests = signal<ToolRequest[]>([]);
  private readonly _customTools = signal<Tool[]>([]);
  private readonly _isLoading = signal(false);

  readonly tools = this._tools.asReadonly();
  readonly myRequests = this._myRequests.asReadonly();
  readonly customTools = this._customTools.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();

  // ============================================================================
  // Tool Catalog
  // ============================================================================

  /**
   * Get tool catalog for current business
   * Returns tools based on business domain and subscription tier
   */
  getToolCatalog(category?: ToolCategory): Observable<ToolCatalogResponse> {
    this._isLoading.set(true);

    let params = new HttpParams();
    if (category) {
      params = params.set('category', category);
    }

    return this.http.get<ToolCatalogResponse>(
      `${this.apiUrl}/businesses/me/tool-catalog`,
      { params }
    ).pipe(
      tap(response => {
        if (response.success) {
          this._tools.set(response.tools);
        }
        this._isLoading.set(false);
      }),
      catchError(error => {
        console.error('Failed to load tool catalog:', error);
        this._isLoading.set(false);
        throw error;
      })
    );
  }

  /**
   * Get detailed information about a specific tool
   */
  getToolDetails(toolSlug: string): Observable<ToolDetails> {
    return this.http.get<ToolDetailsResponse>(
      `${this.apiUrl}/businesses/me/tool-catalog/${toolSlug}`
    ).pipe(
      map(response => response.tool)
    );
  }

  // ============================================================================
  // Custom Tools
  // ============================================================================

  /**
   * Get valid tool categories from the backend
   */
  getToolCategories(): Observable<string[]> {
    return this.http.get<{ success: boolean; data: string[] }>(
      `${this.apiUrl}/businesses/tool-categories`
    ).pipe(map(r => r.data));
  }

  /**
   * Get custom tools for the business (includes disabled tools)
   */
  getCustomTools(): Observable<Tool[]> {
    this._isLoading.set(true);
    return this.http.get<{ success: boolean; data: Tool[]; total: number }>(
      `${this.apiUrl}/businesses/me/custom-tools`
    ).pipe(
      tap(response => {
        if (response.success) {
          this._customTools.set(response.data);
        }
        this._isLoading.set(false);
      }),
      catchError(error => {
        console.error('Failed to load custom tools:', error);
        this._isLoading.set(false);
        throw error;
      }),
      map(response => response.data)
    );
  }

  /**
   * Get a specific custom tool
   */
  getCustomTool(toolId: string): Observable<ToolDetails> {
    return this.http.get<{ success: boolean; data: ToolDetails }>(
      `${this.apiUrl}/businesses/me/custom-tools/${toolId}`
    ).pipe(
      map(response => response.data)
    );
  }

  /**
   * Create a new custom tool
   */
  createCustomTool(input: CreateCustomToolInput): Observable<Tool> {
    return this.http.post<{ success: boolean; message: string; data: Tool }>(
      `${this.apiUrl}/businesses/me/custom-tools`,
      input
    ).pipe(
      tap(response => {
        if (response.success) {
          this._customTools.update(tools => [response.data, ...tools]);
        }
      }),
      map(response => response.data)
    );
  }

  /**
   * Update an existing custom tool
   */
  updateCustomTool(toolId: string, input: UpdateCustomToolInput): Observable<Tool> {
    return this.http.put<{ success: boolean; message: string; data: Tool }>(
      `${this.apiUrl}/businesses/me/custom-tools/${toolId}`,
      input
    ).pipe(
      tap(response => {
        if (response.success) {
          this._customTools.update(tools => 
            tools.map(t => (t.tool_id === toolId ? response.data : t))
          );
        }
      }),
      map(response => response.data)
    );
  }

  /**
   * Delete a custom tool
   */
  deleteCustomTool(toolId: string): Observable<void> {
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.apiUrl}/businesses/me/custom-tools/${toolId}`
    ).pipe(
      tap(() => {
        this._customTools.update(tools => tools.filter(t => t.tool_id !== toolId));
      }),
      map(() => void 0)
    );
  }

  /**
   * Toggle custom tool enable state
   */
  toggleCustomTool(toolId: string): Observable<Tool> {
    return this.http.post<{ success: boolean; message: string; data: Tool }>(
      `${this.apiUrl}/businesses/me/custom-tools/${toolId}/toggle`,
      {}
    ).pipe(
      tap(response => {
        if (response.success) {
          this._customTools.update(tools => 
            tools.map(t => (t.tool_id === toolId ? response.data : t))
          );
        }
      }),
      map(response => response.data)
    );
  }

  // ============================================================================
  // Tool Requests
  // ============================================================================

  /**
   * Submit a new tool request
   */
  createToolRequest(input: CreateToolRequestInput): Observable<ToolRequest> {
    return this.http.post<ToolRequestResponse>(
      `${this.apiUrl}/businesses/me/tool-requests`,
      input
    ).pipe(
      tap(response => {
        if (response.success) {
          // Add to local cache
          this._myRequests.update(requests => [response.data, ...requests]);
        }
      }),
      map(response => response.data)
    );
  }

  /**
   * Get my business's tool requests
   */
  getMyToolRequests(
    status?: string,
    page: number = 1,
    pageSize: number = 20
  ): Observable<ToolRequestListResponse> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('page_size', pageSize.toString());

    if (status) {
      params = params.set('status', status);
    }

    return this.http.get<ToolRequestListResponse>(
      `${this.apiUrl}/businesses/me/tool-requests`,
      { params }
    ).pipe(
      tap(response => {
        if (response.success) {
          this._myRequests.set(response.requests);
        }
      })
    );
  }

  /**
   * Get a specific tool request
   */
  getToolRequest(requestId: string): Observable<ToolRequest> {
    return this.http.get<{ success: boolean; data: ToolRequest }>(
      `${this.apiUrl}/businesses/me/tool-requests/${requestId}`
    ).pipe(
      map(response => response.data)
    );
  }

  /**
   * Delete a pending tool request
   */
  deleteToolRequest(requestId: string): Observable<void> {
    return this.http.delete<{ success: boolean }>(
      `${this.apiUrl}/businesses/me/tool-requests/${requestId}`
    ).pipe(
      tap(() => {
        // Remove from local cache
        this._myRequests.update(requests =>
          requests.filter(r => r.request_id !== requestId)
        );
      }),
      map(() => void 0)
    );
  }

  // ============================================================================
  // Tool Request Discovery & Upvoting
  // ============================================================================

  /**
   * Discover tool requests from all businesses
   * Shows pending requests sorted by upvotes
   */
  discoverToolRequests(
    page: number = 1,
    pageSize: number = 20
  ): Observable<ToolRequestListResponse> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('page_size', pageSize.toString());

    return this.http.get<ToolRequestListResponse>(
      `${this.apiUrl}/businesses/tool-requests/discover`,
      { params }
    );
  }

  /**
   * Upvote a tool request
   */
  upvoteToolRequest(requestId: string): Observable<UpvoteResponse> {
    return this.http.post<UpvoteResponse>(
      `${this.apiUrl}/businesses/tool-requests/${requestId}/upvote`,
      {}
    );
  }

  /**
   * Remove upvote from a tool request
   */
  removeUpvote(requestId: string): Observable<UpvoteResponse> {
    return this.http.delete<UpvoteResponse>(
      `${this.apiUrl}/businesses/tool-requests/${requestId}/upvote`
    );
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  /**
   * Clear cached data
   */
  clearCache(): void {
    this._tools.set([]);
    this._customTools.set([]);
    this._myRequests.set([]);
  }

  /**
   * Get available tools (from cache)
   */
  getAvailableTools(): Tool[] {
    return this._tools().filter(t => t.available);
  }

  /**
   * Get locked tools (from cache)
   */
  getLockedTools(): Tool[] {
    return this._tools().filter(t => !t.available);
  }
}
