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

import { Injectable, inject, signal, effect } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, switchMap, tap, catchError } from 'rxjs/operators';
import { environment } from '@env';
import { AuthService } from './auth.service';
import {
  Tool,
  ToolDetails,
  ToolCatalogResponse,
  ToolDetailsResponse,
  CustomToolsResponse,
  CustomToolDraft,
  CustomToolDraftResponse,
  CustomToolDraftsResponse,
  CustomToolDraftValidationResponse,
  PublishCustomToolDraftResponse,
  ToolRequest,
  CreateToolRequestInput,
  ToolRequestListResponse,
  ToolRequestResponse,
  UpvoteResponse,
  ToolCategory,
  CreateCustomToolInput,
  UpdateCustomToolInput
} from '@core/models/tool.model';

interface CacheOptions {
  forceRefresh?: boolean;
}

interface CacheEntry<T> {
  value: T;
  fetchedAt: number;
}

const TOOL_CATALOG_CACHE_TTL_MS = 5 * 60_000;
const CUSTOM_TOOL_CACHE_TTL_MS = 60_000;
const CUSTOM_TOOL_DRAFT_CACHE_TTL_MS = 60_000;

@Injectable({
  providedIn: 'root'
})
export class ToolService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;
  private readonly authService = inject(AuthService);

  // Cached data
  private readonly _tools = signal<Tool[]>([]);
  private readonly _myRequests = signal<ToolRequest[]>([]);
  private readonly _customTools = signal<Tool[]>([]);
  private readonly _customToolDrafts = signal<CustomToolDraft[]>([]);
  private readonly _isLoading = signal(false);
  private readonly _customToolLimit = signal<number | null>(null);
  private readonly _customToolRemaining = signal<number | null>(null);
  private readonly _customToolAuthoringEnabled = signal(environment.features.customToolAuthoring);
  private readonly _customToolBusinessTier = signal<string | null>(null);
  private _activeScopeKey = '';
  private readonly _toolCatalogCache = new Map<string, CacheEntry<ToolCatalogResponse>>();
  private _customToolsFetchedAt = 0;
  private _customToolDraftsFetchedAt = 0;

  readonly tools = this._tools.asReadonly();
  readonly myRequests = this._myRequests.asReadonly();
  readonly customTools = this._customTools.asReadonly();
  readonly customToolDrafts = this._customToolDrafts.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly customToolLimit = this._customToolLimit.asReadonly();
  readonly customToolRemaining = this._customToolRemaining.asReadonly();
  readonly customToolAuthoringEnabled = this._customToolAuthoringEnabled.asReadonly();
  readonly customToolBusinessTier = this._customToolBusinessTier.asReadonly();

  constructor() {
    this._activeScopeKey = this.getScopeKey();

    effect(() => {
      const scopeKey = this.getScopeKey();
      if (scopeKey === this._activeScopeKey) {
        return;
      }

      this._activeScopeKey = scopeKey;
      this._tools.set([]);
      this._myRequests.set([]);
      this._customTools.set([]);
      this._customToolDrafts.set([]);
      this._isLoading.set(false);
      this._customToolLimit.set(null);
      this._customToolRemaining.set(null);
      this._customToolBusinessTier.set(null);
      this._customToolAuthoringEnabled.set(environment.features.customToolAuthoring);
      this.clearResponseCaches();
    }, { allowSignalWrites: true });
  }

  // ============================================================================
  // Tool Catalog
  // ============================================================================

  /**
   * Get tool catalog for current business
   * Returns tools based on business domain and subscription tier
   */
  getToolCatalog(category?: ToolCategory, options: CacheOptions = {}): Observable<ToolCatalogResponse> {
    const cacheKey = category || '__all__';
    const cached = this._toolCatalogCache.get(cacheKey);
    if (!options.forceRefresh && this.isFresh(cached, TOOL_CATALOG_CACHE_TTL_MS)) {
      this._tools.set(cached.value.tools || []);
      return of(cached.value);
    }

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
          this._tools.set(response.tools || []);
          this._toolCatalogCache.set(cacheKey, this.cacheEntry(response));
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
  getCustomTools(options: CacheOptions = {}): Observable<Tool[]> {
    if (!options.forceRefresh && this.hasFreshCustomToolsCache()) {
      return of(this._customTools());
    }

    this._isLoading.set(true);
    return this.http.get<CustomToolsResponse>(
      `${this.apiUrl}/businesses/me/custom-tools`
    ).pipe(
      tap(response => {
        if (response.success) {
          this._customTools.set(response.data);
          this._customToolLimit.set(response.limit ?? null);
          this._customToolRemaining.set(response.remaining ?? null);
          this._customToolAuthoringEnabled.set(
            environment.features.customToolAuthoring && (response.authoring_enabled ?? true)
          );
          this._customToolBusinessTier.set(response.business_tier ?? null);
          this._customToolsFetchedAt = Date.now();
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
   * Get editable custom tool drafts. Drafts are Business Service control-plane
   * records and do not appear in Ask AI until published.
   */
  getCustomToolDrafts(options: CacheOptions = {}): Observable<CustomToolDraft[]> {
    if (!options.forceRefresh && this.hasFreshDraftsCache()) {
      return of(this._customToolDrafts());
    }

    return this.http.get<CustomToolDraftsResponse>(
      `${this.apiUrl}/businesses/me/custom-tool-drafts`
    ).pipe(
      tap(response => {
        if (response.success) {
          this._customToolDrafts.set(response.data || []);
          this._customToolDraftsFetchedAt = Date.now();
        }
      }),
      map(response => response.data || [])
    );
  }

  createCustomToolDraft(input: Partial<CreateCustomToolInput>, sourceToolId?: string): Observable<CustomToolDraft> {
    return this.http.post<CustomToolDraftResponse>(
      `${this.apiUrl}/businesses/me/custom-tool-drafts`,
      { payload: input, source_tool_id: sourceToolId || null }
    ).pipe(
      tap(response => {
        if (response.success) {
          this._customToolDrafts.update(drafts => [response.data, ...drafts]);
          this._customToolDraftsFetchedAt = Date.now();
        }
      }),
      map(response => response.data)
    );
  }

  updateCustomToolDraft(draftId: string, input: Partial<CreateCustomToolInput>): Observable<CustomToolDraft> {
    return this.http.put<CustomToolDraftResponse>(
      `${this.apiUrl}/businesses/me/custom-tool-drafts/${draftId}`,
      { payload: input }
    ).pipe(
      tap(response => {
        if (response.success) {
          this._customToolDrafts.update(drafts =>
            drafts.map(draft => draft.draft_id === draftId ? response.data : draft)
          );
          this._customToolDraftsFetchedAt = Date.now();
        }
      }),
      map(response => response.data)
    );
  }

  validateCustomToolDraft(draftId: string): Observable<CustomToolDraftValidationResponse['data']> {
    return this.http.post<CustomToolDraftValidationResponse>(
      `${this.apiUrl}/businesses/me/custom-tool-drafts/${draftId}/validate`,
      {}
    ).pipe(map(response => response.data));
  }

  publishCustomToolDraft(draftId: string): Observable<Tool> {
    return this.http.post<PublishCustomToolDraftResponse>(
      `${this.apiUrl}/businesses/me/custom-tool-drafts/${draftId}/publish`,
      {}
    ).pipe(
      tap(response => {
        if (response.success) {
          const draftBeforePublish = this._customToolDrafts().find(draft => draft.draft_id === draftId);
          const isNewToolPublish = !draftBeforePublish?.source_tool_id && !draftBeforePublish?.published_tool_id;
          this._toolCatalogCache.clear();
          this._customTools.update(tools => {
            const withoutExisting = tools.filter(t => t.tool_id !== response.data.tool_id);
            return [response.data, ...withoutExisting];
          });
          this._customToolsFetchedAt = Date.now();
          this._customToolDrafts.update(drafts =>
            drafts.map(draft =>
              draft.draft_id === draftId
                ? { ...draft, status: 'published', published_tool_id: response.data.tool_id }
                : draft
            )
          );
          this._customToolDraftsFetchedAt = Date.now();
          if (isNewToolPublish) {
            this._customToolRemaining.update(remaining =>
              remaining === null ? null : Math.max(remaining - 1, 0)
            );
          }
        }
      }),
      map(response => response.data)
    );
  }

  deleteCustomToolDraft(draftId: string): Observable<void> {
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.apiUrl}/businesses/me/custom-tool-drafts/${draftId}`
    ).pipe(
      tap(() => {
        this._customToolDrafts.update(drafts => drafts.filter(draft => draft.draft_id !== draftId));
        this._customToolDraftsFetchedAt = Date.now();
      }),
      map(() => void 0)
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
   * Create a new custom tool through the draft quality gate, then publish it.
   */
  createCustomTool(input: CreateCustomToolInput): Observable<Tool> {
    return this.createCustomToolDraft(input).pipe(
      switchMap(draft => this.publishCustomToolDraft(draft.draft_id))
    );
  }

  /**
   * Update an existing custom tool through an edit draft, then publish it.
   */
  updateCustomTool(toolId: string, input: UpdateCustomToolInput): Observable<Tool> {
    return this.createCustomToolDraft(input, toolId).pipe(
      switchMap(draft => this.publishCustomToolDraft(draft.draft_id)),
      tap(tool => {
        this._customTools.update(tools =>
          tools.map(t => (t.tool_id === toolId ? tool : t))
        );
      })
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
        this._toolCatalogCache.clear();
        this._customTools.update(tools => tools.filter(t => t.tool_id !== toolId));
        this._customToolsFetchedAt = Date.now();
        this._customToolRemaining.update(remaining =>
          remaining === null ? null : remaining + 1
        );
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
          this._toolCatalogCache.clear();
          this._customTools.update(tools => 
            tools.map(t => (t.tool_id === toolId ? response.data : t))
          );
          this._customToolsFetchedAt = Date.now();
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

  private getScopeKey(): string {
    const user = this.authService.currentUser();
    const userId = String(user?.id || user?.email || 'anonymous').trim().toLowerCase();
    const businessId = String(user?.business_id || 'no_business').trim().toLowerCase();
    return `${userId}::${businessId}`;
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
    this._customToolDrafts.set([]);
    this.clearResponseCaches();
  }

  private cacheEntry<T>(value: T): CacheEntry<T> {
    return { value, fetchedAt: Date.now() };
  }

  private isFresh<T>(entry: CacheEntry<T> | undefined, ttlMs: number): entry is CacheEntry<T> {
    return !!entry && Date.now() - entry.fetchedAt < ttlMs;
  }

  private hasFreshCustomToolsCache(): boolean {
    return this._customToolsFetchedAt > 0 && Date.now() - this._customToolsFetchedAt < CUSTOM_TOOL_CACHE_TTL_MS;
  }

  private hasFreshDraftsCache(): boolean {
    return this._customToolDraftsFetchedAt > 0 && Date.now() - this._customToolDraftsFetchedAt < CUSTOM_TOOL_DRAFT_CACHE_TTL_MS;
  }

  private clearResponseCaches(): void {
    this._toolCatalogCache.clear();
    this._customToolsFetchedAt = 0;
    this._customToolDraftsFetchedAt = 0;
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
