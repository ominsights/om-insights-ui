/**
 * Query Service
 * Handles AI queries through the authenticated Business Service proxy.
 *
 * Browser code must never carry Context Engine service credentials. Business
 * Service injects trusted business/user context and signs the CE request server-side.
 */

import { Injectable, inject, signal, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { catchError, finalize, tap } from 'rxjs/operators';
import { environment } from '@env';
import {
  QueryRequest,
  QueryResponse,
  ResponseMode,
  DataType,
  AskAiActiveContext,
  AskAiSelectedContextMutation,
  SourceRef,
  TokenUsageSummary,
  CacheMetadata,
  ContextStrategy,
  QueryErrorContext
} from '@core/models/tool.model';
import { IdentityScopeService } from './identity-scope.service';

export interface QueryHistoryItem {
  id: string;
  query: string;
  response: string;
  tools_used: string[];
  selected_tools?: string[];
  timestamp: Date;
}

export interface NormalizedQueryResult {
  query: string;
  response: string;
  responseMode: string;
  toolsUsed: string[];
  selectedTools: string[];
  sources: SourceRef[];
  tokenUsage?: TokenUsageSummary;
  cache?: CacheMetadata;
  contextStrategy?: ContextStrategy;
  executionWarnings: Record<string, unknown>[];
  structuredData?: Record<string, unknown> | null;
  requestId?: string;
  traceId?: string;
  sessionId?: string;
  activeContext?: AskAiActiveContext;
  scopeRevision?: number;
}

export interface NormalizedQueryError {
  message: string;
  traceId?: string;
  errorContext?: QueryErrorContext;
}

export interface QueryOptions {
  responseMode?: ResponseMode;
  dataType?: DataType;
  debug?: boolean;
  selected_context?: AskAiSelectedContextMutation;
  selected_tools?: string[];
  client_session_id?: string;
  session_id?: string;     // Canonical BS session ID when known.
  idempotency_key?: string; // Reused for explicit user retry of the same request
}

@Injectable({
  providedIn: 'root'
})
export class QueryService {
  private readonly http = inject(HttpClient);
  private readonly identityScope = inject(IdentityScopeService);
  
  private readonly apiUrl = environment.apiUrl;

  // State
  private readonly _isQuerying = signal(false);
  private readonly _queryHistory = signal<QueryHistoryItem[]>([]);
  private readonly _currentSessionId = signal<string>('');

  readonly isQuerying = this._isQuerying.asReadonly();
  readonly queryHistory = this._queryHistory.asReadonly();
  readonly currentSessionId = this._currentSessionId.asReadonly();

  private _activeScopeKey = '';

  constructor() {
    this._activeScopeKey = this.identityScope.scopeKey();

    effect(() => {
      const scopeKey = this.identityScope.scopeKey();
      if (scopeKey === this._activeScopeKey) {
        return;
      }

      this._activeScopeKey = scopeKey;
      this._queryHistory.set([]);
      this._currentSessionId.set('');
      this._isQuerying.set(false);
    });
  }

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
   * @param options - Optional query options (selected_tools, responseMode, etc.)
   */
  executeQuery(
    businessId: string,
    query: string,
    options?: QueryOptions
  ): Observable<QueryResponse> {
    const scope = this.identityScope.capture();
    this._isQuerying.set(true);

    const responseMode = this.normalizeResponseMode(options?.responseMode);
    const selectedTools = options?.selected_tools;
    const sessionId = options?.session_id || (options?.client_session_id ? undefined : this._currentSessionId() || undefined);

    const request: QueryRequest = {
      request_id: this.generateRequestId(),
      session_id: sessionId,
      client_session_id: options?.client_session_id,
      idempotency_key: options?.idempotency_key || this.generateIdempotencyKey(),
      query,
      selected_context: options?.selected_context,
      selected_tools: selectedTools,
      response_mode: responseMode,
      data_type: options?.dataType,
      debug: options?.debug || false
    };

    return this.http.post<QueryResponse>(
      `${this.apiUrl}/query`,
      request
    ).pipe(
      // Do not auto-retry POST /query.
      // The current tool surface is read-heavy, but future tools may trigger
      // external side effects. Retrying without request-level idempotency would
      // create duplicate-execution risk at the browser boundary.
      tap(response => {
        if (!this.identityScope.isCurrent(scope)) {
          return;
        }
        const normalized = this.normalizeResponse(response, {
          query,
          selectedTools
        });
        if (normalized) {
          // Add to history
          const historyItem: QueryHistoryItem = {
            id: this.generateId(),
            query: normalized.query,
            response: normalized.response,
            tools_used: normalized.toolsUsed,
            selected_tools: normalized.selectedTools,
            timestamp: new Date()
          };
          
          this._queryHistory.update(history => [historyItem, ...history].slice(0, 50));
        }
      }),
      catchError(error => {
        throw error;
      }),
      finalize(() => {
        if (this.identityScope.isCurrent(scope)) {
          this._isQuerying.set(false);
        }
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
   * Clear the active canonical session. Business Service creates canonical IDs.
   */
  newSession(): void {
    this._currentSessionId.set('');
    this._queryHistory.set([]);
  }

  /**
   * Re-run a previous query
   */
  rerunQuery(historyItem: QueryHistoryItem, businessId: string): Observable<QueryResponse> {
    return this.executeQuery(
      businessId,
      historyItem.query,
      historyItem.selected_tools?.length ? { selected_tools: historyItem.selected_tools } : undefined
    );
  }

  normalizeResponse(
    response: QueryResponse | null | undefined,
    options?: { query?: string; selectedTools?: string[] }
  ): NormalizedQueryResult | null {
    if (!response?.success || !response.data) {
      return null;
    }

    const data = response.data;
    const selectedTools = [...(options?.selectedTools || [])];
    const cache = data.cache;

    return {
      query: options?.query || '',
      response: data.response,
      responseMode: data.response_mode || 'auto',
      toolsUsed: [...(data.tools_used || [])],
      selectedTools,
      sources: [...(data.sources || [])],
      tokenUsage: data.token_usage,
      cache,
      contextStrategy: data.context_strategy,
      executionWarnings: [...(data.execution_warnings || [])],
      structuredData: data.structured_data ?? null,
      requestId: data.request_id,
      traceId: data.trace_id,
      sessionId: data.session_id,
      activeContext: data.active_context,
      scopeRevision: data.scope_revision
    };
  }

  normalizeError(error: any): NormalizedQueryError {
    const payload = error?.error;
    const detail = payload?.detail;
    const traceId = payload?.trace_id || detail?.trace_id;
    const errorContext = payload?.error_context || detail?.error_context;
    const nestedError = payload?.error && typeof payload.error === 'object' ? payload.error : null;

    const rawMessage =
      (typeof payload?.error === 'string' ? payload.error : null) ||
      (typeof nestedError?.message === 'string' ? nestedError.message : null) ||
      (typeof payload?.message === 'string' ? payload.message : null) ||
      (typeof detail?.message === 'string' ? detail.message : null) ||
      (typeof error?.message === 'string' ? error.message : null) ||
      null;

    const message = this.sanitizeErrorMessage(rawMessage);

    return {
      message,
      traceId,
      errorContext
    };
  }

  private sanitizeErrorMessage(rawMessage: string | null): string {
    // Defense-in-depth only. Business Service still owns typed, safe user-facing errors.
    const fallback = 'Something went wrong. Please try again.';
    const message = rawMessage?.replace(/\s+/g, ' ').trim();

    if (!message) {
      return fallback;
    }

    const unsafePattern = /traceback|stack trace|mongodb|mongo|redis|postgres|mysql|sqlalchemy|pymongo|localhost|127\.0\.0\.1|0\.0\.0\.0|internal server|connection string|execute-api|amazonaws|arn:aws|access[_-]?key|secret|\.py\b|\.ts\b|\bat\s+[\w.$<>]+\s*\(/i;

    if (unsafePattern.test(message)) {
      return fallback;
    }

    return message.length > 200 ? `${message.slice(0, 200)}...` : message;
  }

  // ============================================================================
  // Private Helpers
  // ============================================================================

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  private generateId(): string {
    return `qry_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  generateIdempotencyKey(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `idem_${Date.now()}_${Math.random().toString(36).substring(2, 12)}`;
  }

  private normalizeResponseMode(mode?: ResponseMode): ResponseMode {
    if (!mode) {
      return 'auto';
    }

    // CE does not accept "chart"; degrade it to the closest supported mode.
    return (mode as string) === 'chart' ? 'tabular' : mode;
  }

}
