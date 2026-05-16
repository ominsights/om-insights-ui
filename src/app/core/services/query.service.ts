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
import { catchError, finalize, takeUntil, tap } from 'rxjs/operators';
import { environment } from '@env';
import {
  QueryRequest,
  QueryResponse,
  ResponseMode,
  DataType,
  QueryRecordScope,
  SourceRef,
  TokenUsageSummary,
  CacheMetadata,
  ContextStrategy,
  QueryErrorContext
} from '@core/models/tool.model';
import { AuthService } from './auth.service';
import { BusinessService } from './business.service';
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
}

export interface NormalizedQueryError {
  message: string;
  traceId?: string;
  errorContext?: QueryErrorContext;
}

export interface QueryOptions {
  tools?: string[];
  responseMode?: ResponseMode;
  dataType?: DataType;
  debug?: boolean;
  record_scope?: QueryRecordScope; // Generic user-selected record boundary; BS resolves trusted scope.
  document_id?: string;    // Scope retrieval to a single document's chunks
  matter_id?: string;      // Compatibility selector while older clients/BS contracts are in flight
  project_id?: string;     // Compatibility selector while older clients/BS contracts are in flight
  session_id?: string;     // Override session ID for backend persistence
  idempotency_key?: string; // Reused for explicit user retry of the same request
  document_filenames?: string[];  // Explicitly selected document filenames; not a passive uploaded-doc inventory
  document_scope_origin?: 'selected_document' | 'document_chat' | 'explicit_user_selection';
  kb_entry_ids?: string[]; // Knowledge Base entries to inject into this query
}

@Injectable({
  providedIn: 'root'
})
export class QueryService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly businessService = inject(BusinessService);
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
    }, { allowSignalWrites: true });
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
   * @param options - Optional query options (tools, responseMode, etc.)
   */
  executeQuery(
    businessId: string,
    query: string,
    options?: QueryOptions
  ): Observable<QueryResponse> {
    const scope = this.identityScope.capture();
    this._isQuerying.set(true);

    // Get user_id from auth service for per-user session isolation
    const userId = this.authService.currentUser()?.id;

    const responseMode = this.normalizeResponseMode(options?.responseMode);
    const metadata: Record<string, unknown> = {};
    if (options?.kb_entry_ids?.length) {
      metadata['kb_entry_ids'] = options.kb_entry_ids;
    }
    if (options?.document_id) {
      metadata['document_scope_origin'] = options.document_scope_origin || 'selected_document';
    }
    const scopedDocumentFilenames = options?.document_id
      ? options.document_filenames?.filter(name => !!name?.trim())
      : undefined;
    const filters = options?.document_id
      ? { document_id: options.document_id }
      : undefined;

    const request: QueryRequest = {
      request_id: this.generateRequestId(),
      business_id: businessId,
      user_id: userId,
      session_id: options?.session_id || this._currentSessionId() || this.generateSessionId(),
      idempotency_key: options?.idempotency_key || this.generateIdempotencyKey(),
      query,
      record_scope: options?.record_scope,
      matter_id: options?.matter_id,
      project_id: options?.project_id,
      domain: this.getBusinessDomain(),
      active_tools: options?.tools,
      document_filenames: scopedDocumentFilenames?.length ? scopedDocumentFilenames : undefined,
      response_mode: responseMode,
      data_type: options?.dataType,
      filters,
      metadata: Object.keys(metadata).length ? metadata : undefined,
      debug: options?.debug || false
    };

    return this.http.post<QueryResponse>(
      `${this.apiUrl}/query`,
      request
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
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
          selectedTools: options?.tools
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
    return this.executeQuery(
      businessId,
      historyItem.query,
      historyItem.selected_tools?.length ? { tools: historyItem.selected_tools } : undefined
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
    const cache = data.cache ?? (
      data.cache_hit !== undefined || data.cache_tier !== undefined
        ? {
            hit: !!data.cache_hit,
            tier: data.cache_tier ?? null
          }
        : undefined
    );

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
      traceId: data.trace_id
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

  /**
   * Generate an opaque client session key for UX continuity; Business Service scopes it by auth.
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

  generateIdempotencyKey(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `idem_${Date.now()}_${Math.random().toString(36).substring(2, 12)}`;
  }

  /**
   * Get the business domain from the cached business object.
   * Falls back to 'all' if business not loaded yet.
   */
  private getBusinessDomain(): string {
    return this.businessService.currentBusiness()?.domain || 'all';
  }

  private normalizeResponseMode(mode?: ResponseMode): ResponseMode {
    if (!mode) {
      return 'auto';
    }

    // CE does not accept "chart"; degrade it to the closest supported mode.
    return (mode as string) === 'chart' ? 'tabular' : mode;
  }

}
