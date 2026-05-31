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
import { Observable, Subject, of } from 'rxjs';
import { catchError, finalize, map, shareReplay, switchMap, takeUntil, tap } from 'rxjs/operators';
import { environment } from '@env';
import {
  CUSTOM_TOOL_CACHE_TTL_MS,
  CUSTOM_TOOL_DRAFT_CACHE_TTL_MS,
  TOOL_CATALOG_CACHE_TTL_MS,
} from '@core/constants/cache.constants';
import { IdentityScopeService, IdentityScopeSnapshot } from './identity-scope.service';
import { SubscriptionService } from './subscription.service';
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

@Injectable({
  providedIn: 'root'
})
export class ToolService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;
  private readonly identityScope = inject(IdentityScopeService);
  private readonly subscriptionService = inject(SubscriptionService);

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
  private readonly _toolCatalogRequests = new Map<string, Observable<ToolCatalogResponse>>();
  private _customToolsRequest$: Observable<Tool[]> | null = null;
  private _customToolDraftsRequest$: Observable<CustomToolDraft[]> | null = null;
  private _cacheGeneration = 0;
  private _customToolsFetchedAt = 0;
  private _customToolDraftsFetchedAt = 0;
  private readonly toolCatalogInvalidatedSubject = new Subject<void>();

  readonly tools = this._tools.asReadonly();
  readonly myRequests = this._myRequests.asReadonly();
  readonly customTools = this._customTools.asReadonly();
  readonly customToolDrafts = this._customToolDrafts.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly customToolLimit = this._customToolLimit.asReadonly();
  readonly customToolRemaining = this._customToolRemaining.asReadonly();
  readonly customToolAuthoringEnabled = this._customToolAuthoringEnabled.asReadonly();
  readonly customToolBusinessTier = this._customToolBusinessTier.asReadonly();
  readonly toolCatalogInvalidated$ = this.toolCatalogInvalidatedSubject.asObservable();

  constructor() {
    this._activeScopeKey = this.identityScope.scopeKey();

    this.subscriptionService.planChanged$.subscribe(() => this.clearCache());

    effect(() => {
      const scopeKey = this.identityScope.scopeKey();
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
    });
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
    const inFlight = this._toolCatalogRequests.get(cacheKey);
    if (!options.forceRefresh && inFlight) {
      return inFlight;
    }

    const scope = this.identityScope.capture();
    const cacheGeneration = this._cacheGeneration;
    this._isLoading.set(true);

    let params = new HttpParams();
    if (category) {
      params = params.set('category', category);
    }

    const request$ = this.http.get<ToolCatalogResponse>(
      `${this.apiUrl}/businesses/me/tool-catalog`,
      { params }
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      tap(response => {
        if (response.success && this.canWrite(scope, cacheGeneration)) {
          this._tools.set(response.tools || []);
          this._toolCatalogCache.set(cacheKey, this.cacheEntry(response));
        }
      }),
      catchError(error => {
        console.error('Tool catalog unavailable:', this.safeErrorSummary(error));
        throw error;
      }),
      finalize(() => {
        if (this.identityScope.isCurrent(scope)) {
          this._isLoading.set(false);
        }
        this._toolCatalogRequests.delete(cacheKey);
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );

    this._toolCatalogRequests.set(cacheKey, request$);
    return request$;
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
    if (!options.forceRefresh && this._customToolsRequest$) {
      return this._customToolsRequest$;
    }

    const scope = this.identityScope.capture();
    const cacheGeneration = this._cacheGeneration;
    this._isLoading.set(true);
    const request$ = this.http.get<CustomToolsResponse>(
      `${this.apiUrl}/businesses/me/custom-tools`
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      tap(response => {
        if (response.success && this.canWrite(scope, cacheGeneration)) {
          this._customTools.set(response.data);
          this._customToolLimit.set(response.limit ?? null);
          this._customToolRemaining.set(response.remaining ?? null);
          this._customToolAuthoringEnabled.set(
            environment.features.customToolAuthoring && (response.authoring_enabled ?? true)
          );
          this._customToolBusinessTier.set(response.business_tier ?? null);
          this._customToolsFetchedAt = Date.now();
        }
      }),
      catchError(error => {
        console.error('Custom tools unavailable:', this.safeErrorSummary(error));
        throw error;
      }),
      map(response => response.data),
      finalize(() => {
        if (this.identityScope.isCurrent(scope)) {
          this._isLoading.set(false);
        }
        if (this._customToolsRequest$ === request$) {
          this._customToolsRequest$ = null;
        }
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );

    this._customToolsRequest$ = request$;
    return request$;
  }

  /**
   * Get editable custom tool drafts. Drafts are Business Service control-plane
   * records and do not appear in Ask AI until published.
   */
  getCustomToolDrafts(options: CacheOptions = {}): Observable<CustomToolDraft[]> {
    if (!options.forceRefresh && this.hasFreshDraftsCache()) {
      return of(this._customToolDrafts());
    }
    if (!options.forceRefresh && this._customToolDraftsRequest$) {
      return this._customToolDraftsRequest$;
    }

    const scope = this.identityScope.capture();
    const cacheGeneration = this._cacheGeneration;
    const request$ = this.http.get<CustomToolDraftsResponse>(
      `${this.apiUrl}/businesses/me/custom-tool-drafts`
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      tap(response => {
        if (response.success && this.canWrite(scope, cacheGeneration)) {
          this._customToolDrafts.set(response.data || []);
          this._customToolDraftsFetchedAt = Date.now();
        }
      }),
      map(response => response.data || []),
      finalize(() => {
        if (this._customToolDraftsRequest$ === request$) {
          this._customToolDraftsRequest$ = null;
        }
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );

    this._customToolDraftsRequest$ = request$;
    return request$;
  }

  createCustomToolDraft(input: Partial<CreateCustomToolInput>, sourceToolId?: string): Observable<CustomToolDraft> {
    const scope = this.identityScope.capture();
    return this.http.post<CustomToolDraftResponse>(
      `${this.apiUrl}/businesses/me/custom-tool-drafts`,
      { payload: input, source_tool_id: sourceToolId || null }
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      tap(response => {
        if (response.success && this.identityScope.isCurrent(scope)) {
          this._customToolDrafts.update(drafts => [response.data, ...drafts]);
          this._customToolDraftsFetchedAt = Date.now();
        }
      }),
      map(response => response.data)
    );
  }

  updateCustomToolDraft(draftId: string, input: Partial<CreateCustomToolInput>): Observable<CustomToolDraft> {
    const scope = this.identityScope.capture();
    return this.http.put<CustomToolDraftResponse>(
      `${this.apiUrl}/businesses/me/custom-tool-drafts/${draftId}`,
      { payload: input }
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      tap(response => {
        if (response.success && this.identityScope.isCurrent(scope)) {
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
    const scope = this.identityScope.capture();
    return this.http.post<PublishCustomToolDraftResponse>(
      `${this.apiUrl}/businesses/me/custom-tool-drafts/${draftId}/publish`,
      {}
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      tap(response => {
        if (response.success && this.identityScope.isCurrent(scope)) {
          const draftBeforePublish = this._customToolDrafts().find(draft => draft.draft_id === draftId);
          const isNewToolPublish = !draftBeforePublish?.source_tool_id && !draftBeforePublish?.published_tool_id;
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
          this.invalidateToolCatalog();
        }
      }),
      map(response => response.data)
    );
  }

  deleteCustomToolDraft(draftId: string): Observable<void> {
    const scope = this.identityScope.capture();
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.apiUrl}/businesses/me/custom-tool-drafts/${draftId}`
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      tap(() => {
        if (this.identityScope.isCurrent(scope)) {
          this._customToolDrafts.update(drafts => drafts.filter(draft => draft.draft_id !== draftId));
          this._customToolDraftsFetchedAt = Date.now();
        }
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
    const scope = this.identityScope.capture();
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.apiUrl}/businesses/me/custom-tools/${toolId}`
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      tap(() => {
        if (this.identityScope.isCurrent(scope)) {
          this._customTools.update(tools => tools.filter(t => t.tool_id !== toolId));
          this._customToolsFetchedAt = Date.now();
          this._customToolRemaining.update(remaining =>
            remaining === null ? null : remaining + 1
          );
          this.invalidateToolCatalog();
        }
      }),
      map(() => void 0)
    );
  }

  /**
   * Toggle custom tool enable state
   */
  toggleCustomTool(toolId: string): Observable<Tool> {
    const scope = this.identityScope.capture();
    return this.http.post<{ success: boolean; message: string; data: Tool }>(
      `${this.apiUrl}/businesses/me/custom-tools/${toolId}/toggle`,
      {}
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      tap(response => {
        if (response.success && this.identityScope.isCurrent(scope)) {
          this._customTools.update(tools => 
            tools.map(t => (t.tool_id === toolId ? response.data : t))
          );
          this._customToolsFetchedAt = Date.now();
          this.invalidateToolCatalog();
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
    const scope = this.identityScope.capture();
    return this.http.post<ToolRequestResponse>(
      `${this.apiUrl}/businesses/me/tool-requests`,
      input
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      tap(response => {
        if (response.success && this.identityScope.isCurrent(scope)) {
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

    const scope = this.identityScope.capture();
    return this.http.get<ToolRequestListResponse>(
      `${this.apiUrl}/businesses/me/tool-requests`,
      { params }
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      tap(response => {
        if (response.success && this.identityScope.isCurrent(scope)) {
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
    const scope = this.identityScope.capture();
    return this.http.delete<{ success: boolean }>(
      `${this.apiUrl}/businesses/me/tool-requests/${requestId}`
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      tap(() => {
        if (this.identityScope.isCurrent(scope)) {
          // Remove from local cache
          this._myRequests.update(requests =>
            requests.filter(r => r.request_id !== requestId)
          );
        }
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
    this._cacheGeneration += 1;
    this.invalidateToolCatalog({ incrementGeneration: false });
    this._toolCatalogRequests.clear();
    this._customToolsRequest$ = null;
    this._customToolDraftsRequest$ = null;
    this._customToolsFetchedAt = 0;
    this._customToolDraftsFetchedAt = 0;
  }

  private invalidateToolCatalog(options: { incrementGeneration?: boolean } = {}): void {
    if (options.incrementGeneration !== false) {
      this._cacheGeneration += 1;
    }
    this._toolCatalogCache.clear();
    this._toolCatalogRequests.clear();
    this.toolCatalogInvalidatedSubject.next();
  }

  private canWrite(scope: IdentityScopeSnapshot, cacheGeneration: number): boolean {
    return this.identityScope.isCurrent(scope) && this._cacheGeneration === cacheGeneration;
  }

  private safeErrorSummary(error: unknown): string {
    const status = (error as { status?: unknown } | null)?.status;
    return status ? `status ${status}` : 'request failed';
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
