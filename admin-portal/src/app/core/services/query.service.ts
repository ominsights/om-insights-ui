/**
 * Query Service
 * Handles queries to Context Engine
 * 
 * IMPORTANT: This service calls Context Engine DIRECTLY, not through Business Service.
 * Business Service handles business data, Context Engine handles AI queries.
 */

import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { QueryRequest, QueryResponse } from '../models/tool.model';

export interface QueryHistoryItem {
  id: string;
  query: string;
  response: string;
  tools_used: string[];
  timestamp: Date;
  latency_ms: number;
}

@Injectable({
  providedIn: 'root'
})
export class QueryService {
  private readonly http = inject(HttpClient);
  
  // Context Engine URL (separate from Business Service)
  private readonly contextEngineUrl = environment.contextEngineUrl || 'http://localhost:8000';

  // State
  private readonly _isQuerying = signal(false);
  private readonly _queryHistory = signal<QueryHistoryItem[]>([]);
  private readonly _currentSessionId = signal<string>(this.generateSessionId());

  readonly isQuerying = this._isQuerying.asReadonly();
  readonly queryHistory = this._queryHistory.asReadonly();
  readonly currentSessionId = this._currentSessionId.asReadonly();

  /**
   * Execute a query against Context Engine
   * 
   * @param businessId - The business ID for context
   * @param query - The user's natural language query
   * @param tools - Optional list of tool slugs to use
   */
  executeQuery(
    businessId: string,
    query: string,
    tools?: string[]
  ): Observable<QueryResponse> {
    this._isQuerying.set(true);

    const request: QueryRequest = {
      business_id: businessId,
      session_id: this._currentSessionId(),
      query,
      tools
    };

    return this.http.post<QueryResponse>(
      `${this.contextEngineUrl}/v1/query`,
      request
    ).pipe(
      tap(response => {
        if (response.success) {
          // Add to history
          const historyItem: QueryHistoryItem = {
            id: this.generateId(),
            query,
            response: response.response,
            tools_used: response.tools_used,
            timestamp: new Date(),
            latency_ms: response.latency_ms
          };
          
          this._queryHistory.update(history => [historyItem, ...history].slice(0, 50));
        }
        this._isQuerying.set(false);
      }),
      catchError(error => {
        console.error('Query failed:', error);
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
   * Start a new session
   */
  newSession(): void {
    this._currentSessionId.set(this.generateSessionId());
    this._queryHistory.set([]);
  }

  /**
   * Re-run a previous query
   */
  rerunQuery(historyItem: QueryHistoryItem, businessId: string): Observable<QueryResponse> {
    return this.executeQuery(businessId, historyItem.query, historyItem.tools_used);
  }

  // ============================================================================
  // Private Helpers
  // ============================================================================

  private generateSessionId(): string {
    return `sess_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  private generateId(): string {
    return `qry_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}
