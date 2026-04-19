/**
 * Query Service
 * Handles queries to Context Engine
 * 
 * IMPORTANT: This service calls Context Engine DIRECTLY, not through Business Service.
 * Business Service handles business data, Context Engine handles AI queries.
 */

import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { tap, catchError, retry } from 'rxjs/operators';
import { timer } from 'rxjs';
import { environment } from '@env';
import { QueryRequest, QueryResponse, ResponseMode, DataType } from '@core/models/tool.model';
import { AuthService } from './auth.service';
import { BusinessService } from './business.service';
import { BusinessPlan } from '@core/models/business.model';

export interface QueryHistoryItem {
  id: string;
  query: string;
  response: string;
  tools_used: string[];
  timestamp: Date;
}

export interface QueryOptions {
  tools?: string[];
  responseMode?: ResponseMode;
  dataType?: DataType;
  debug?: boolean;
  document_id?: string;    // Scope retrieval to a single document's chunks
  session_id?: string;     // Override session ID for backend persistence
  document_filenames?: string[];  // User's uploaded doc filenames for context-aware tool selection
  kb_entry_ids?: string[]; // Knowledge Base entries to inject into this query
}

@Injectable({
  providedIn: 'root'
})
export class QueryService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly businessService = inject(BusinessService);
  
  // Context Engine URL (separate from Business Service)
  private readonly contextEngineUrl = environment.contextEngineUrl || 'http://localhost:8000';

  // State
  private readonly _isQuerying = signal(false);
  private readonly _queryHistory = signal<QueryHistoryItem[]>([]);
  private readonly _currentSessionId = signal<string>('');

  readonly isQuerying = this._isQuerying.asReadonly();
  readonly queryHistory = this._queryHistory.asReadonly();
  readonly currentSessionId = this._currentSessionId.asReadonly();

  /**
   * Set the current session ID explicitly (e.g., when resuming a session).
   */
  setSessionId(sessionId: string): void {
    this._currentSessionId.set(sessionId);
  }

  /**
   * Execute a query against Context Engine
   * 
   * @param businessId - The business ID for context
   * @param query - The user's natural language query
   * @param options - Optional query options (tools, responseMode, etc.)
   */
  executeQuery(
    businessId: string,
    query: string,
    options?: QueryOptions
  ): Observable<QueryResponse> {
    this._isQuerying.set(true);

    // Get user_id from auth service for per-user session isolation
    const userId = this.authService.currentUser()?.id;

    const responseMode = this.normalizeResponseMode(options?.responseMode);

    const request: QueryRequest = {
      request_id: this.generateRequestId(),
      business_id: businessId,
      user_id: userId,
      session_id: options?.session_id || this._currentSessionId() || this.generateSessionId(),
      query,
      domain: this.getBusinessDomain(),
      tier: this.mapPlanToTier(this.businessService.currentBusiness()?.plan),
      active_tools: options?.tools,
      document_filenames: options?.document_filenames,
      response_mode: responseMode,
      data_type: options?.dataType,
      filters: options?.document_id ? { document_id: options.document_id } : undefined,
      metadata: options?.kb_entry_ids?.length ? { kb_entry_ids: options.kb_entry_ids } : undefined,
      debug: options?.debug || false
    };

    return this.http.post<QueryResponse>(
      `${this.contextEngineUrl}/v1/context-engine`,
      request,
      {
        headers: environment.ceApiKey
          ? { 'X-API-Key': environment.ceApiKey }
          : {}
      }
    ).pipe(
      // Retry once on 503 (API Gateway timeout) — the CE may still be processing
      // and a retry often hits the cache or gets a faster response
      retry({
        count: 1,
        delay: (error, retryCount) => {
          if (error?.status === 503) {
            return timer(2000); // Wait 2s before retry
          }
          throw error; // Don't retry other errors
        }
      }),
      tap(response => {
        if (response.success && response.data) {
          // Add to history
          const historyItem: QueryHistoryItem = {
            id: this.generateId(),
            query,
            response: response.data.response,
            tools_used: response.data.tools_used || [],
            timestamp: new Date()
          };
          
          this._queryHistory.update(history => [historyItem, ...history].slice(0, 50));
        }
        this._isQuerying.set(false);
      }),
      catchError(error => {
        this._isQuerying.set(false);
        throw error;
      })
    );
  }

  /**
   * Get recent queries (from local cache)
   */
  getRecentQueries(limit: number = 5): QueryHistoryItem[] {
    return this._queryHistory().slice(0, limit);
  }

  /**
   * Clear query history
   */
  clearHistory(): void {
    this._queryHistory.set([]);
  }

  /**
   * Start a new session with a debuggable, context-rich session ID.
   */
  newSession(): void {
    this._currentSessionId.set(this.generateSessionId());
    this._queryHistory.set([]);
  }

  /**
   * Re-run a previous query
   */
  rerunQuery(historyItem: QueryHistoryItem, businessId: string): Observable<QueryResponse> {
    return this.executeQuery(businessId, historyItem.query, { tools: historyItem.tools_used });
  }

  // ============================================================================
  // Private Helpers
  // ============================================================================

  /**
   * Generate a debuggable session ID that encodes business and user context.
   * Format: sess_{bizShort}_{userShort}_{timestamp}_{random}
   * Example: sess_kumar_usr42_1713400000_a3f8k2m
   */
  private generateSessionId(): string {
    const biz = this.businessService.currentBusiness()?.business_id;
    const user = this.authService.currentUser()?.id;
    const bizShort = biz ? biz.substring(0, 8) : 'nobiz';
    const userShort = user ? user.substring(0, 6) : 'anon';
    const ts = Math.floor(Date.now() / 1000); // Unix seconds (shorter than millis)
    const rand = Math.random().toString(36).substring(2, 7);
    return `sess_${bizShort}_${userShort}_${ts}_${rand}`;
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  private generateId(): string {
    return `qry_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Get the business domain from the cached business object.
   * Falls back to 'all' if business not loaded yet.
   */
  private getBusinessDomain(): string {
    return this.businessService.currentBusiness()?.domain || 'all';
  }

  /**
   * Map BusinessPlan enum to CE tier values.
   * CE accepts: 'free' | 'pro' | 'enterprise'
   * Business model has: 'free' | 'starter' | 'growth' | 'pro'
   *
   * Mapping: free -> free, starter/growth -> free, pro -> pro
   * Enterprise is not in BusinessPlan yet — reserved for future.
   */
  private mapPlanToTier(plan?: string): 'free' | 'pro' | 'enterprise' {
    switch (plan) {
      case BusinessPlan.PRO:
        return 'pro';
      case BusinessPlan.FREE:
      case BusinessPlan.STARTER:
      case BusinessPlan.GROWTH:
      default:
        return 'free';
    }
  }

  private normalizeResponseMode(mode?: ResponseMode): ResponseMode {
    if (!mode) {
      return 'auto';
    }

    // CE does not accept "chart"; degrade it to the closest supported mode.
    return (mode as string) === 'chart' ? 'tabular' : mode;
  }
}
