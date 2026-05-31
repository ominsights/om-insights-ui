/**
 * Session Service
 * Manages Ask AI chat sessions across browser state and Business Service.
 *
 * The backend is the source of truth when available; localStorage is kept as a
 * current-browser cache and as a fallback only when the backend is unavailable.
 */

import { Injectable, inject, signal, effect } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, finalize, map, shareReplay, switchMap, takeUntil, timeout } from 'rxjs/operators';
import { environment } from '@env';
import {
  CHAT_SESSION_CHANNEL,
  CHAT_SESSION_EVENT_KEY,
  CHAT_SESSION_STORAGE_KEY_PREFIX,
  LEGACY_CHAT_SESSION_STORAGE_KEY,
} from '@core/constants/storage.constants';
import {
  SESSION_CACHE_TTL_MS,
  SESSION_HYDRATE_TIMEOUT_MS,
} from '@core/constants/cache.constants';
import { AuthService } from './auth.service';
import { IdentityScopeService } from './identity-scope.service';
import {
  hasLocalTransientMessage,
  mergeExternalSessionSnapshot,
  mergeSessionPreservingLocalTransient,
  shouldPreserveInFlightSession,
} from './chat-session-isolation';
import {
  SourceRef,
  TokenUsageSummary,
  CacheMetadata,
  ContextStrategy,
  AskAiActiveContext,
  AskAiSelectedContextMutation,
  ResponseMode,
  ToolSideEffect
} from '@core/models/tool.model';
import { isMainAskAiSession, normalizeChatSessionSurface } from './chat-session-surface';

export interface QueryRetrySnapshot {
  query: string;
  selectedTools: string[];
  selectedToolSideEffects: ToolSideEffect[];
  responseMode?: ResponseMode;
  selectedContext?: AskAiSelectedContextMutation;
  sessionId: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  toolUsed?: string;
  toolsUsed?: string[];
  selectedTools?: string[];
  sources?: SourceRef[];
  tokenUsage?: TokenUsageSummary;
  responseMode?: string;
  structuredData?: Record<string, unknown> | null;
  contextStrategy?: ContextStrategy;
  cache?: CacheMetadata;
  executionWarnings?: Record<string, unknown>[];
  requestId?: string;
  traceId?: string;
  idempotencyKey?: string;
  retrySnapshot?: QueryRetrySnapshot;
  isError?: boolean;
  isLoading?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  documentId?: string | null;
  activeContext?: AskAiActiveContext | null;
  scopeRevision?: number;
  surface?: string;
  clientSessionId?: string;
  isTemporary?: boolean;
  messageCount?: number;
  lastMessagePreview?: string | null;
  isHydrated?: boolean;
  isHydrating?: boolean;
  hydrateError?: boolean;
}

export interface SessionSummary {
  session_id: string;
  summary: string | null;
  turn_count: number;
  last_updated?: string;
  has_summary: boolean;
}

interface SessionLoadOptions {
  forceRefresh?: boolean;
}

type SessionEventType = 'created' | 'updated' | 'deleted';

interface SessionSyncEvent {
  source: string;
  type: SessionEventType;
  storageKey: string;
  sessionId?: string;
  timestamp: number;
}

@Injectable({
  providedIn: 'root'
})
export class SessionService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;
  private readonly authService = inject(AuthService);
  private readonly identityScope = inject(IdentityScopeService);

  private readonly _sessions = signal<ChatSession[]>([]);
  private readonly _isLoading = signal(false);
  private _activeStorageKey = '';
  private _sessionsFetchedAt = 0;
  private _sessionsRequest$: Observable<ChatSession[]> | null = null;
  private readonly _sessionRequests = new Map<string, Observable<ChatSession | null>>();
  private readonly instanceId = Math.random().toString(36).slice(2);
  private broadcastChannel?: BroadcastChannel;

  readonly sessions = this._sessions.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();

  constructor() {
    this._activeStorageKey = this.getStorageKey();
    this.purgeLegacyStorage();
    this.setupCrossTabSessionSync();

    effect(() => {
      const scopeKey = this.getStorageKey();
      if (scopeKey === this._activeStorageKey) {
        return;
      }

      this._activeStorageKey = scopeKey;
      this._sessions.set([]);
      this._isLoading.set(false);
      this._sessionsFetchedAt = 0;
      this._sessionsRequest$ = null;
      this._sessionRequests.clear();
    });
  }

  /**
   * Load sessions from Backend, with local storage fallback.
   * Excludes document-modal chat sessions from the general Ask AI sidebar.
   */
  loadSessions(options: SessionLoadOptions = {}): Observable<ChatSession[]> {
    const allCachedSessions = this._sessions();
    const cachedSessions = this.listVisibleSessions(allCachedSessions);
    if (!options.forceRefresh && cachedSessions.length > 0 && this.hasFreshSessionCache()) {
      this._isLoading.set(false);
      return of(cachedSessions);
    }
    if (!options.forceRefresh && this._sessionsRequest$) {
      return this._sessionsRequest$;
    }

    const scope = this.identityScope.capture();
    this._isLoading.set(true);
    this.markPerf('ask_ai.session_list.start');

    const params = new HttpParams().set('limit', '20');
    const request$ = this.http.get<{success: boolean, sessions: any[], total: number}>(`${this.apiUrl}/sessions`, { params }).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      map(res => {
        const backendSessions = (res.sessions || [])
          .filter(s => this.isSessionListVisible(s.document_id, s.surface))
          .map(s => this.mapBackendListItem(s));
        return this.mergeSessionList(backendSessions);
      }),
      map(sessions => sessions.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())),
      map(sessions => sessions.slice(0, 20)),
      map(sessions => {
        if (this.identityScope.isCurrent(scope)) {
          this._sessions.set(this.withPreservedLocalSessions(sessions));
          this._sessionsFetchedAt = Date.now();
        }
        return sessions;
      }),
      catchError((err) => {
        if (!this.canUseLocalSessionFallback(err)) {
          if (this.identityScope.isCurrent(scope)) {
            this._sessions.set([]);
            this._sessionsFetchedAt = 0;
            this.saveToLocalStorage(this._sessions());
          }
          return of([]);
        }
        this.logSessionFallback(
          'SessionService: Failed to load sessions from backend, falling back to localStorage',
          err
        );
        const local = this.listVisibleSessions(this.loadFromLocalStorage());
        if (this.identityScope.isCurrent(scope)) {
          this._sessions.set(this.withPreservedLocalSessions(local));
          this._sessionsFetchedAt = 0;
        }
        return of(local);
      }),
      finalize(() => {
        this.markPerf('ask_ai.session_list.end');
        this.measurePerf('ask_ai.session_list.duration', 'ask_ai.session_list.start', 'ask_ai.session_list.end');
        if (this.identityScope.isCurrent(scope)) {
          this._isLoading.set(false);
        }
        if (this._sessionsRequest$ === request$) {
          this._sessionsRequest$ = null;
        }
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );

    this._sessionsRequest$ = request$;
    return request$;
  }

  private logSessionFallback(message: string, err: unknown): void {
    const status = (err as { status?: number } | null)?.status;
    const detail = (err as { message?: string } | null)?.message;
    if (status === 0) {
      console.debug(message, status, detail);
      return;
    }
    console.error(message, status, detail);
  }

  /**
   * Get a single session by ID
   */
  getSession(sessionId: string): Observable<ChatSession | null> {
    const inFlight = this._sessionRequests.get(sessionId);
    if (inFlight) {
      return inFlight;
    }

    const scope = this.identityScope.capture();
    this.markSessionHydrating(sessionId, true);
    this.markPerf('ask_ai.session_hydration.start');

    const request$ = this.http.get<{success: boolean, session: any}>(
      `${this.apiUrl}/sessions/${sessionId}`,
    ).pipe(
      timeout(SESSION_HYDRATE_TIMEOUT_MS),
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      map(res => {
        if (res.session) {
          const session = this.mapBackendSession(res.session);
          if (this.identityScope.isCurrent(scope)) {
            this.updateLocalSession(session);
          }
          return session;
        }
        return null;
      }),
      catchError((err) => {
        if (this.isTerminalSessionMissingError(err)) {
          if (this.identityScope.isCurrent(scope)) {
            this.evictLocalSession(sessionId);
            this.markSessionHydrating(sessionId, false);
          }
          return of(null);
        }
        if (!this.canUseLocalSessionFallback(err)) {
          if (this.identityScope.isCurrent(scope)) {
            this.markSessionHydrating(sessionId, false);
          }
          return of(null);
        }
        const sessions = this.loadFromLocalStorage();
        const local = sessions.find(s => s.id === sessionId) || null;
        this.logSessionFallback(
          `SessionService: Failed to fetch session ${sessionId}, falling back to localStorage`,
          err
        );
        if (this.identityScope.isCurrent(scope)) {
          if (local) {
            this.updateLocalSession(local);
          }
          this.markSessionHydrateError(sessionId);
        }
        return of(local);
      }),
      finalize(() => {
        this.markPerf('ask_ai.session_hydration.end');
        this.measurePerf('ask_ai.session_hydration.duration', 'ask_ai.session_hydration.start', 'ask_ai.session_hydration.end');
        this._sessionRequests.delete(sessionId);
        if (this.identityScope.isCurrent(scope)) {
          this.markSessionHydrating(sessionId, false);
        }
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );

    this._sessionRequests.set(sessionId, request$);
    return request$;
  }

  getDocumentSession(documentId: string): Observable<ChatSession | null> {
    const scope = this.identityScope.capture();
    const local = this.loadFromLocalStorage().find(session =>
      session.documentId === documentId
        && normalizeChatSessionSurface(session.surface, session.documentId).surface === 'document_chat'
    ) || null;
    const params = new HttpParams()
      .set('document_id', documentId)
      .set('limit', '1');

    return this.http.get<{ success: boolean; sessions: any[]; total: number }>(`${this.apiUrl}/sessions`, { params }).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      switchMap(res => {
        const first = (res.sessions || [])[0];
        const sessionId = first?.id || first?.session_id;
        if (!sessionId && this.identityScope.isCurrent(scope)) {
          this.evictLocalDocumentSession(documentId);
        }
        return sessionId ? this.getSession(sessionId) : of(null);
      }),
      catchError(err => {
        if (!this.canUseLocalSessionFallback(err)) {
          return of(null);
        }
        this.logSessionFallback(
          `SessionService: Failed to fetch document session ${documentId}, falling back to localStorage`,
          err
        );
        return of(local);
      })
    );
  }

  ensureSessionHydrated(sessionId: string): Observable<ChatSession | null> {
    const existing = this._sessions().find(s => s.id === sessionId);
    if (existing?.isHydrated) {
      return of(existing);
    }
    return this.getSession(sessionId);
  }

  private listVisibleSessions(sessions: ChatSession[]): ChatSession[] {
    return sessions.filter(session => this.isSessionListVisible(session.documentId, session.surface));
  }

  private preservableLocalSessions(sessions: ChatSession[]): ChatSession[] {
    return sessions.filter(session =>
      normalizeChatSessionSurface(session.surface, session.documentId).surface === 'document_chat'
      || !!session.isTemporary
      || hasLocalTransientMessage(session)
    );
  }

  private withPreservedLocalSessions(backendSessions: ChatSession[]): ChatSession[] {
    const nextIds = new Set(backendSessions.map(session => session.id));
    const preserved = this.preservableLocalSessions(this._sessions())
      .filter(session => !nextIds.has(session.id));
    return [...backendSessions, ...preserved];
  }

  /**
   * Create a new session in backend
   */
  createSession(title: string = 'New Chat'): Observable<ChatSession> {
    const scope = this.identityScope.capture();
    return this.http.post<{success: boolean, session: any}>(`${this.apiUrl}/sessions`, { title }).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      map(res => {
        const newSession = this.mapBackendSession(res.session);
        if (this.identityScope.isCurrent(scope)) {
          this._sessions.update(sessions => [newSession, ...sessions]);
          this._sessionsFetchedAt = Date.now();
          this.saveToLocalStorage(this._sessions());
          this.publishSessionEvent('created', newSession.id);
        }
        return newSession;
      }),
      catchError((err) => {
        console.error('SessionService: Failed to create session on backend, creating locally', err?.status, err?.message);
        // Fallback local
        const now = new Date();
        const clientSessionId = `local_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const session: ChatSession = {
          id: clientSessionId,
          title,
          messages: [],
          createdAt: now,
          updatedAt: now,
          clientSessionId,
          isTemporary: true,
          isHydrated: true
        };
        if (this.identityScope.isCurrent(scope)) {
          this._sessions.update(sessions => [session, ...sessions]);
          this._sessionsFetchedAt = Date.now();
          this.saveToLocalStorage(this._sessions());
          this.publishSessionEvent('created', session.id);
        }
        return of(session);
      })
    );
  }

  renameSession(sessionId: string, title: string): Observable<ChatSession | null> {
    const scope = this.identityScope.capture();
    const cleanTitle = title.trim() || 'New Chat';
    const existing = this._sessions().find(session => session.id === sessionId) || null;
    if (existing) {
      this.updateLocalSession({ ...existing, title: cleanTitle, updatedAt: new Date() });
    }

    return this.http.patch<{success: boolean, session: any}>(
      `${this.apiUrl}/sessions/${sessionId}/title`,
      { title: cleanTitle },
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      map(res => {
        const updated = this.mapBackendSession(res.session);
        if (this.identityScope.isCurrent(scope)) {
          this.updateLocalSession(updated);
        }
        return updated;
      }),
      catchError((err) => {
        console.error(`SessionService: Failed to rename session ${sessionId}`, err?.status, err?.message);
        if (this.identityScope.isCurrent(scope)) {
          if (this.isTerminalSessionMissingError(err)) {
            this.evictLocalSession(sessionId);
          } else if (existing) {
            this.updateLocalSession(existing);
          }
        }
        return of(null);
      })
    );
  }

  /**
   * Delete a session
   */
  deleteSession(sessionId: string): Observable<boolean> {
    const scope = this.identityScope.capture();
    const previousSessions = this._sessions();
    this._sessions.update(sessions => sessions.filter(s => s.id !== sessionId));
    this._sessionsFetchedAt = Date.now();
    this.saveToLocalStorage(this._sessions());
    this.publishSessionEvent('deleted', sessionId);

    return this.http.delete(`${this.apiUrl}/sessions/${sessionId}`).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      map(() => true),
      catchError((err) => {
        if (this.isTerminalSessionMissingError(err)) {
          return of(true);
        }
        if (this.identityScope.isCurrent(scope)) {
          this._sessions.set(previousSessions);
          this._sessionsFetchedAt = Date.now();
          this.saveToLocalStorage(this._sessions());
          this.publishSessionEvent('updated', sessionId);
        }
        return of(false);
      })
    );
  }

  /**
   * Get the AI-generated session summary from Context Engine.
   * Used by the eye icon in the session sidebar for quick preview.
   * Calls through Business Service so CE credentials never ship to the browser.
   */
  getSessionSummary(sessionId: string, _businessId: string): Observable<SessionSummary> {
    const scope = this.identityScope.capture();
    return this.http.get<{ success: boolean; data: SessionSummary }>(
      `${this.apiUrl}/query/session/${sessionId}/summary`
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      map(res => res.data),
      catchError(() => of({
        session_id: sessionId,
        summary: null,
        turn_count: 0,
        has_summary: false,
      }))
    );
  }

  /**
   * Update local session (for real-time updates before backend sync).
   * moveToTop: only true when the user actively interacts (sends a message,
   * edits title). Hydration and background syncs pass false to keep the
   * sidebar order stable.
   */
  updateLocalSession(session: ChatSession, moveToTop: boolean = false, options: { persist?: boolean; broadcast?: boolean } = {}): void {
    const uiSession = this.sessionForUiState(session);
    this._sessions.update(sessions => {
      const idx = sessions.findIndex(s => s.id === uiSession.id);
      if (idx >= 0) {
        if (shouldPreserveInFlightSession(sessions[idx], uiSession)) {
          const copy = [...sessions];
          copy[idx] = mergeSessionPreservingLocalTransient(sessions[idx], uiSession);
          return copy;
        }
        if (hasLocalTransientMessage(sessions[idx])) {
          const copy = [...sessions];
          copy[idx] = mergeSessionPreservingLocalTransient(sessions[idx], uiSession);
          return copy;
        }
        if (moveToTop) {
          const others = sessions.filter(s => s.id !== uiSession.id);
          return [uiSession, ...others];
        }
        // In-place update — preserve sidebar order
        const copy = [...sessions];
        copy[idx] = uiSession;
        return copy;
      }
      // New session — always goes to top
      return [uiSession, ...sessions];
    });
    this._sessionsFetchedAt = Date.now();
    if (options.persist !== false) {
      this.saveToLocalStorage(this._sessions());
      if (options.broadcast !== false) {
        this.publishSessionEvent('updated', uiSession.id);
      }
    }
  }

  incrementMessageCount(sessionId: string, delta: number = 1): void {
    if (!sessionId || !Number.isFinite(delta) || delta === 0) {
      return;
    }
    this._sessions.update(sessions => sessions.map(session => {
      if (session.id !== sessionId) {
        return session;
      }
      const current = session.messageCount ?? session.messages.filter(m => !m.isLoading).length;
      return { ...session, messageCount: Math.max(0, current + delta) };
    }));
    this.saveToLocalStorage(this._sessions());
    this.publishSessionEvent('updated', sessionId);
  }

  replaceLocalSessionId(previousId: string, nextSession: ChatSession): void {
    if (!previousId || previousId === nextSession.id) {
      this.updateLocalSession(nextSession, false);
      return;
    }
    const uiSession = this.sessionForUiState(nextSession);
    this._sessions.update(sessions => {
      const previous = sessions.find(session => session.id === previousId);
      const mergedSession = previous
        ? mergeSessionPreservingLocalTransient(previous, uiSession)
        : uiSession;
      const withoutPrevious = sessions.filter(session => session.id !== previousId && session.id !== uiSession.id);
      return [mergedSession, ...withoutPrevious];
    });
    this._sessionRequests.delete(previousId);
    this._sessionsFetchedAt = Date.now();
    this.saveToLocalStorage(this._sessions());
    this.publishSessionEvent('updated', uiSession.id);
  }

  evictLocalSession(sessionId: string, options: { broadcast?: boolean } = {}): void {
    if (!sessionId) {
      return;
    }
    const beforeLength = this._sessions().length;
    this._sessions.update(sessions => sessions.filter(session => session.id !== sessionId));
    if (this._sessions().length === beforeLength) {
      return;
    }
    this._sessionRequests.delete(sessionId);
    this._sessionsFetchedAt = Date.now();
    this.saveToLocalStorage(this._sessions());
    if (options.broadcast !== false) {
      this.publishSessionEvent('deleted', sessionId);
    }
  }

  private evictLocalDocumentSession(documentId: string): void {
    const isMatchingDocumentChat = (session: ChatSession): boolean =>
      session.documentId === documentId
      && normalizeChatSessionSurface(session.surface, session.documentId).surface === 'document_chat';

    const currentSessions = this._sessions();
    const localSessions = this.loadFromLocalStorage();
    const removedIds = new Set<string>([
      ...currentSessions.filter(isMatchingDocumentChat).map(session => session.id),
      ...localSessions.filter(isMatchingDocumentChat).map(session => session.id),
    ]);

    if (removedIds.size === 0) {
      return;
    }

    const nextCurrent = currentSessions.filter(session => !isMatchingDocumentChat(session));
    this._sessions.set(nextCurrent);
    this._sessionsFetchedAt = Date.now();

    const nextById = new Map<string, ChatSession>();
    for (const session of localSessions.filter(session => !isMatchingDocumentChat(session))) {
      nextById.set(session.id, session);
    }
    for (const session of nextCurrent) {
      nextById.set(session.id, session);
    }
    this.saveToLocalStorage(Array.from(nextById.values()));

    for (const sessionId of removedIds) {
      this._sessionRequests.delete(sessionId);
      this.publishSessionEvent('deleted', sessionId);
    }
  }

  private sessionForUiState(session: ChatSession): ChatSession {
    const persistedMessages = (session.messages || []).filter(m => !m.isLoading);
    const surfaceFields = normalizeChatSessionSurface(session.surface, session.documentId);
    return {
      ...session,
      documentId: surfaceFields.documentId,
      surface: surfaceFields.surface,
      messageCount: session.messageCount ?? persistedMessages.length,
      lastMessagePreview: session.lastMessagePreview ?? this.previewFromMessages(persistedMessages),
    };
  }

  // ============================================================================
  // Private Helpers
  // ============================================================================

  /**
   * Parse a timestamp string as UTC.
   * Handles both ISO 8601 with Z suffix and naive timestamps (assumes UTC).
   */
  private parseUtcTimestamp(ts: any): Date {
    if (!ts) return new Date();
    const str = typeof ts === 'string' ? ts : String(ts);
    // If no timezone info, append Z to treat as UTC
    if (!str.endsWith('Z') && !str.includes('+') && !str.includes('-', 10)) {
      return new Date(str + 'Z');
    }
    return new Date(str);
  }

  private mapBackendSession(s: any): ChatSession {
    const surfaceFields = normalizeChatSessionSurface(s.surface, s.document_id || s.documentId || null);
    return {
      id: s.id || s.session_id,
      title: s.title || 'New Chat',
      createdAt: this.parseUtcTimestamp(s.created_at || s.createdAt),
      updatedAt: this.parseUtcTimestamp(s.updated_at || s.updatedAt),
      documentId: surfaceFields.documentId,
      activeContext: s.active_context || s.activeContext || null,
      scopeRevision: Number(s.scope_revision ?? s.scopeRevision ?? s.active_context?.revision ?? s.activeContext?.revision ?? 0),
      surface: surfaceFields.surface,
      messageCount: (s.messages || []).length,
      lastMessagePreview: this.previewFromMessages(s.messages || []),
      isHydrated: true,
      isHydrating: false,
      hydrateError: false,
      messages: (s.messages || []).map((m: any) => ({
        id: m.id,
        role: m.role || 'user',
        content: m.content || '',
        timestamp: this.parseUtcTimestamp(m.timestamp),
        toolUsed: m.tool_used || m.toolUsed,
        toolsUsed: m.tools_used || m.toolsUsed,
        selectedTools: m.selected_tools || m.selectedTools,
        sources: m.sources || [],
        tokenUsage: m.token_usage || m.tokenUsage,
        responseMode: m.response_mode || m.responseMode,
        structuredData: m.structured_data ?? m.structuredData ?? null,
        contextStrategy: m.context_strategy || m.contextStrategy,
        cache: m.cache,
        executionWarnings: m.execution_warnings || m.executionWarnings || [],
        requestId: m.request_id || m.requestId,
        traceId: m.trace_id || m.traceId,
        idempotencyKey: m.idempotency_key || m.idempotencyKey,
        retrySnapshot: m.retry_snapshot || m.retrySnapshot,
        isError: m.is_error ?? m.isError
      }))
    };
  }

  private mapBackendListItem(s: any): ChatSession {
    const surfaceFields = normalizeChatSessionSurface(s.surface, s.document_id || s.documentId || null);
    return {
      id: s.id || s.session_id,
      title: s.title || 'New Chat',
      messages: [],
      createdAt: this.parseUtcTimestamp(s.created_at || s.createdAt),
      updatedAt: this.parseUtcTimestamp(s.updated_at || s.updatedAt),
      documentId: surfaceFields.documentId,
      activeContext: s.active_context || s.activeContext || null,
      scopeRevision: Number(s.scope_revision ?? s.scopeRevision ?? s.active_context?.revision ?? s.activeContext?.revision ?? 0),
      surface: surfaceFields.surface,
      messageCount: Number(s.message_count || s.messageCount || 0),
      lastMessagePreview: s.last_message_preview || s.lastMessagePreview || null,
      isHydrated: false,
      isHydrating: false,
      hydrateError: false,
    };
  }

  private mergeSessionList(listItems: ChatSession[]): ChatSession[] {
    const cached = new Map<string, ChatSession>();
    for (const session of this._sessions()) {
      cached.set(session.id, session);
    }

    return listItems.map(item => {
      const existing = cached.get(item.id);
      if (!existing) {
        return item;
      }

      const existingHasMessages = existing.messages.length > 0;
      return {
        ...item,
        messages: existingHasMessages ? existing.messages : [],
        activeContext: item.activeContext ?? existing.activeContext ?? null,
        scopeRevision: item.scopeRevision ?? existing.scopeRevision ?? 0,
        surface: item.surface ?? existing.surface ?? 'ask_ai',
        isHydrated: !!existing.isHydrated || existingHasMessages,
        isHydrating: false,
        hydrateError: false,
        messageCount: item.messageCount ?? existing.messageCount ?? existing.messages.length,
        lastMessagePreview: item.lastMessagePreview ?? existing.lastMessagePreview ?? this.previewFromMessages(existing.messages),
      };
    });
  }

  private markSessionHydrating(sessionId: string, isHydrating: boolean): void {
    this._sessions.update(sessions => sessions.map(session =>
      session.id === sessionId ? { ...session, isHydrating, hydrateError: false } : session
    ));
  }

  private markSessionHydrateError(sessionId: string): void {
    this._sessions.update(sessions => sessions.map(session =>
      session.id === sessionId ? { ...session, isHydrating: false, hydrateError: true } : session
    ));
  }

  private previewFromMessages(messages: any[]): string | null {
    if (!messages?.length) {
      return null;
    }
    const last = messages[messages.length - 1];
    const content = String(last?.content || '');
    return content.length > 100 ? `${content.slice(0, 100)}...` : content;
  }

  private sanitizeSession(session: ChatSession): ChatSession {
    const messages = (session.messages || []).filter(m => !m.isLoading);
    const surfaceFields = normalizeChatSessionSurface(session.surface, session.documentId);
    return {
      ...session,
      messages,
      messageCount: session.messageCount ?? messages.length,
      lastMessagePreview: session.lastMessagePreview ?? this.previewFromMessages(messages),
      activeContext: session.activeContext ?? null,
      scopeRevision: session.scopeRevision ?? session.activeContext?.revision ?? 0,
      documentId: surfaceFields.documentId,
      surface: surfaceFields.surface,
    };
  }

  private loadFromLocalStorage(): ChatSession[] {
    try {
      const stored = localStorage.getItem(this.getStorageKey());
      if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.map((s: any) => ({
          ...s,
          createdAt: new Date(s.createdAt),
          updatedAt: new Date(s.updatedAt),
          isHydrated: s.isHydrated ?? ((s.messages || []).length > 0),
          isHydrating: false,
          hydrateError: false,
          messages: (s.messages || []).filter((m: any) => !m.isLoading).map((m: any) => ({
            ...m,
            timestamp: new Date(m.timestamp)
          }))
        })).map((session: ChatSession) => this.sanitizeSession(session))
          .filter((s: ChatSession) => !!s.id);
      }
    } catch (e) {
      console.error('Failed to load sessions from localStorage:', e);
    }
    return [];
  }

  private saveToLocalStorage(sessions: ChatSession[]): void {
    try {
      // Cap local storage to most recent 20 sessions to prevent quota overflow
      const trimmed = sessions.slice(0, 20).map(s => this.sanitizeSession(s));
      localStorage.setItem(this.getStorageKey(), JSON.stringify(trimmed));
    } catch (e) {
      // QuotaExceededError — aggressively trim and retry once
      console.warn('localStorage quota exceeded, trimming sessions:', e);
      try {
        const minimal = sessions.slice(0, 5).map(s => this.sanitizeSession(s));
        localStorage.setItem(this.getStorageKey(), JSON.stringify(minimal));
      } catch {
        // Last resort: clear session cache entirely
        localStorage.removeItem(this.getStorageKey());
      }
    }
  }

  private hasFreshSessionCache(): boolean {
    return this._sessionsFetchedAt > 0 && Date.now() - this._sessionsFetchedAt < SESSION_CACHE_TTL_MS;
  }

  shouldRefreshSessionCache(maxAgeMs: number = SESSION_CACHE_TTL_MS): boolean {
    return this._sessionsFetchedAt <= 0 || Date.now() - this._sessionsFetchedAt >= maxAgeMs;
  }

  private getStorageKey(): string {
    const user = this.authService.currentUser();
    const userId = this.toSafeStoragePart(user?.id || user?.email || 'anonymous');
    const businessId = this.toSafeStoragePart(user?.business_id || 'no_business');
    return `${CHAT_SESSION_STORAGE_KEY_PREFIX}:${userId}:${businessId}`;
  }

  private toSafeStoragePart(value: string): string {
    return String(value).trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
  }

  private purgeLegacyStorage(): void {
    try {
      localStorage.removeItem(LEGACY_CHAT_SESSION_STORAGE_KEY);
    } catch {
      // Ignore localStorage access issues
    }
  }

  private setupCrossTabSessionSync(): void {
    if (typeof window === 'undefined') {
      return;
    }

    try {
      this.broadcastChannel = new BroadcastChannel(CHAT_SESSION_CHANNEL);
      this.broadcastChannel.onmessage = (event) => this.handleExternalSessionEvent(event.data);
    } catch {
      this.broadcastChannel = undefined;
    }

    window.addEventListener('storage', (event) => {
      if (event.key !== CHAT_SESSION_EVENT_KEY || !event.newValue) {
        return;
      }
      try {
        this.handleExternalSessionEvent(JSON.parse(event.newValue));
      } catch {
        // Ignore malformed cross-tab payloads.
      }
    });
  }

  private handleExternalSessionEvent(event: Partial<SessionSyncEvent> | null | undefined): void {
    if (!event || event.source === this.instanceId || event.storageKey !== this.getStorageKey()) {
      return;
    }

    this._sessionsRequest$ = null;
    this._sessionRequests.clear();
    this._sessionsFetchedAt = 0;

    const localSessions = this.listVisibleSessions(this.loadFromLocalStorage())
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, 20);
    const deletedSessionId = event.type === 'deleted' ? event.sessionId : undefined;
    this._sessions.set(
      this.withPreservedLocalSessions(
        mergeExternalSessionSnapshot(this._sessions(), localSessions, deletedSessionId)
      )
    );
  }

  private isSessionListVisible(
    documentId: string | undefined | null,
    surface: string | undefined | null = 'ask_ai',
  ): boolean {
    return isMainAskAiSession(surface, documentId);
  }

  private publishSessionEvent(type: SessionEventType, sessionId?: string): void {
    if (typeof window === 'undefined') {
      return;
    }

    const event: SessionSyncEvent = {
      source: this.instanceId,
      type,
      storageKey: this.getStorageKey(),
      sessionId,
      timestamp: Date.now(),
    };

    try {
      this.broadcastChannel?.postMessage(event);
    } catch {
      // BroadcastChannel is best-effort only.
    }

    try {
      localStorage.setItem(CHAT_SESSION_EVENT_KEY, JSON.stringify(event));
    } catch {
      // Storage-event fallback is best-effort only.
    }
  }

  private isTerminalSessionMissingError(err: unknown): boolean {
    const status = (err as { status?: number } | null)?.status;
    const code = this.errorCode(err);
    if (code === 'SESSION_NOT_FOUND' || code === 'SESSION_DELETED' || code === 'NOT_FOUND') {
      return true;
    }
    return status === 404 || status === 410;
  }

  private canUseLocalSessionFallback(err: unknown): boolean {
    const status = (err as { status?: number } | null)?.status;
    if (this.isTerminalSessionMissingError(err)) {
      return false;
    }
    if (status === 401 || status === 403) {
      return false;
    }
    return true;
  }

  private errorCode(err: unknown): string | null {
    const payload = (err as { error?: any } | null)?.error;
    const detail = payload?.detail;
    const nestedError = payload?.error && typeof payload.error === 'object' ? payload.error : null;
    return (
      this.stringCode(nestedError?.code)
      || this.stringCode(payload?.code)
      || this.stringCode(detail?.code)
      || null
    );
  }

  private stringCode(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }

  private markPerf(name: string): void {
    if (typeof performance !== 'undefined' && typeof performance.mark === 'function') {
      performance.mark(name);
    }
  }

  private measurePerf(name: string, start: string, end: string): void {
    if (typeof performance === 'undefined' || typeof performance.measure !== 'function') {
      return;
    }
    try {
      performance.measure(name, start, end);
    } catch {
      // Missing marks are non-critical and should never affect user flow.
    }
  }
}
