/**
 * Session Service
 * Manages Ask AI chat sessions across browser state and Business Service.
 *
 * The backend is the source of truth when available; localStorage is kept as a
 * resilience/cache layer and as a fallback when the backend is unavailable.
 */

import { Injectable, inject, signal, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, forkJoin } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';
import { environment } from '@env';
import { AuthService } from './auth.service';
import {
  SourceRef,
  TokenUsageSummary,
  CacheMetadata,
  ContextStrategy
} from '@core/models/tool.model';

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
  isLoading?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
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

const STORAGE_KEY_PREFIX = 'om_chat_sessions';
const LEGACY_STORAGE_KEY = 'om_chat_sessions';
const SESSION_CACHE_TTL_MS = 60_000;
const SESSION_SYNC_THROTTLE_MS = 60_000;

@Injectable({
  providedIn: 'root'
})
export class SessionService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;
  private readonly authService = inject(AuthService);

  private readonly _sessions = signal<ChatSession[]>([]);
  private readonly _isLoading = signal(false);
  private readonly _isSyncing = signal(false);
  private _activeStorageKey = '';
  private _sessionsFetchedAt = 0;
  private _lastSyncAttemptAt = 0;

  readonly sessions = this._sessions.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isSyncing = this._isSyncing.asReadonly();

  constructor() {
    this._activeStorageKey = this.getStorageKey();
    this.purgeLegacyStorage();

    effect(() => {
      const scopeKey = this.getStorageKey();
      if (scopeKey === this._activeStorageKey) {
        return;
      }

      this._activeStorageKey = scopeKey;
      this._sessions.set([]);
      this._isLoading.set(false);
      this._isSyncing.set(false);
      this._sessionsFetchedAt = 0;
      this._lastSyncAttemptAt = 0;
    }, { allowSignalWrites: true });
  }

  /**
   * Load sessions from Backend, with local storage fallback.
   * Excludes document-specific chat sessions (doc_chat_*) from the Ask AI sidebar.
   */
  loadSessions(options: SessionLoadOptions = {}): Observable<ChatSession[]> {
    const cachedSessions = this._sessions();
    if (!options.forceRefresh && cachedSessions.length > 0 && this.hasFreshSessionCache()) {
      this._isLoading.set(false);
      return of(cachedSessions);
    }

    this._isLoading.set(true);
    return this.http.get<{success: boolean, sessions: any[]}>(`${this.apiUrl}/sessions`).pipe(
      switchMap(res => {
        if (!res.sessions || res.sessions.length === 0) {
          const localSessions = this.loadFromLocalStorage();
          this._sessions.set(localSessions);
          this._sessionsFetchedAt = Date.now();
          this._isLoading.set(false);
          return of(localSessions);
        }

        // Filter out document chat sessions — they belong in the document chat modal, not Ask AI
        const askAiSessions = res.sessions.filter(s => !s.id?.startsWith('doc_chat_') && !s.document_id);

        // Backend returns sorted by updated_at desc — preserve this order
        const topSessions = askAiSessions.slice(0, 10);

        if (topSessions.length === 0) {
          this._sessions.set([]);
          this._sessionsFetchedAt = Date.now();
          this._isLoading.set(false);
          return of([]);
        }

        const fetchObs = topSessions.map(s => this.getSession(s.id));
        
        return forkJoin(fetchObs).pipe(
          map(fullSessions => {
            const valid = fullSessions.filter((s): s is ChatSession => s !== null);
            // Re-sort by updatedAt descending to preserve backend order
            // (forkJoin returns in HTTP response order, not request order)
            valid.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
            this._sessions.set(valid);
            this.saveToLocalStorage(valid);
            this._sessionsFetchedAt = Date.now();
            this._isLoading.set(false);
            return valid;
          })
        );
      }),
      catchError((err) => {
        console.error('SessionService: Failed to load sessions from backend, falling back to localStorage', err?.status, err?.message);
        const local = this.loadFromLocalStorage();
        this._sessions.set(local);
        this._sessionsFetchedAt = Date.now();
        this._isLoading.set(false);
        return of(local);
      })
    );
  }

  /**
   * Get a single session by ID
   */
  getSession(sessionId: string): Observable<ChatSession | null> {
    return this.http.get<{success: boolean, session: any}>(`${this.apiUrl}/sessions/${sessionId}`).pipe(
      map(res => {
        if (res.session) {
          return this.mapBackendSession(res.session);
        }
        return null;
      }),
      catchError((err) => {
        console.error(`SessionService: Failed to fetch session ${sessionId}, falling back to localStorage`, err?.status, err?.message);
        const sessions = this.loadFromLocalStorage();
        return of(sessions.find(s => s.id === sessionId) || null);
      })
    );
  }

  /**
   * Save/sync session to backend
   */
  saveSession(session: ChatSession): Observable<ChatSession> {
    this.updateLocalSession(session);
    
    // Convert to backend format
    const payload = {
      id: session.id,
      title: session.title,
      messages: session.messages.filter(m => !m.isLoading).map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        tool_used: m.toolUsed,
        tools_used: m.toolsUsed,
        selected_tools: m.selectedTools,
        sources: m.sources,
        token_usage: m.tokenUsage,
        response_mode: m.responseMode,
        structured_data: m.structuredData,
        context_strategy: m.contextStrategy,
        cache: m.cache,
        execution_warnings: m.executionWarnings,
        request_id: m.requestId,
        trace_id: m.traceId
      })),
      created_at: session.createdAt,
      updated_at: session.updatedAt
    };

    return this.http.put<{success: boolean, session: any}>(`${this.apiUrl}/sessions/${session.id}`, payload).pipe(
      map(res => {
        const updated = this.mapBackendSession(res.session);
        this.updateLocalSession(updated); // ensure UI reflects exactly
        return updated;
      }),
      catchError((err) => {
        console.error(`SessionService: Failed to save session ${session.id}`, err?.status, err?.message);
        return of(session);
      })
    );
  }

  /**
   * Create a new session in backend
   */
  createSession(title: string = 'New Chat'): Observable<ChatSession> {
    return this.http.post<{success: boolean, session: any}>(`${this.apiUrl}/sessions`, { title }).pipe(
      map(res => {
        const newSession = this.mapBackendSession(res.session);
        this._sessions.update(sessions => [newSession, ...sessions]);
        this._sessionsFetchedAt = Date.now();
        this.saveToLocalStorage(this._sessions());
        return newSession;
      }),
      catchError((err) => {
        console.error('SessionService: Failed to create session on backend, creating locally', err?.status, err?.message);
        // Fallback local
        const now = new Date();
        const session: ChatSession = {
          id: `session_${Date.now()}`,
          title,
          messages: [],
          createdAt: now,
          updatedAt: now
        };
        this._sessions.update(sessions => [session, ...sessions]);
        this._sessionsFetchedAt = Date.now();
        this.saveToLocalStorage(this._sessions());
        return of(session);
      })
    );
  }

  /**
   * Delete a session
   */
  deleteSession(sessionId: string): Observable<boolean> {
    this._sessions.update(sessions => sessions.filter(s => s.id !== sessionId));
    this._sessionsFetchedAt = Date.now();
    this.saveToLocalStorage(this._sessions());

    return this.http.delete(`${this.apiUrl}/sessions/${sessionId}`).pipe(
      map(() => true),
      catchError(() => of(true))
    );
  }

  /**
   * Sync localStorage-only sessions to backend.
   *
   * IMPORTANT: Only syncs sessions that do NOT already exist on the backend.
   * This prevents overwriting newer backend data (e.g. 26 messages) with
   * stale localStorage data (e.g. 2 messages from an earlier snapshot).
   */
  syncLocalToBackend(): Observable<number> {
    const now = Date.now();
    if (now - this._lastSyncAttemptAt < SESSION_SYNC_THROTTLE_MS) {
      return of(0);
    }
    this._lastSyncAttemptAt = now;

    const localSessions = this.loadFromLocalStorage();
    if (localSessions.length === 0) return of(0);

    this._isSyncing.set(true);

    // First, fetch the session list from backend to know which already exist
    return this.http.get<{success: boolean, sessions: any[]}>(`${this.apiUrl}/sessions`).pipe(
      switchMap(res => {
        const backendIds = new Set((res.sessions || []).map((s: any) => s.id));

        // Only sync sessions that are NOT already on the backend
        const localOnly = localSessions.filter(s => !backendIds.has(s.id));

        if (localOnly.length === 0) {
          this._isSyncing.set(false);
          return of(0);
        }

        const payloads = localOnly.map(s => ({
          id: s.id,
          title: s.title,
          messages: s.messages.filter(m => !m.isLoading).map(m => ({
            id: m.id,
            role: m.role,
            content: m.content,
            timestamp: m.timestamp,
            tool_used: m.toolUsed,
            tools_used: m.toolsUsed,
            selected_tools: m.selectedTools,
            sources: m.sources,
            token_usage: m.tokenUsage,
            response_mode: m.responseMode,
            structured_data: m.structuredData,
            context_strategy: m.contextStrategy,
            cache: m.cache,
            execution_warnings: m.executionWarnings,
            request_id: m.requestId,
            trace_id: m.traceId
          })),
          created_at: s.createdAt,
          updated_at: s.updatedAt
        }));

        return this.http.post<{success: boolean, synced_count: number}>(`${this.apiUrl}/sessions/sync`, payloads).pipe(
          map(res => {
            this._isSyncing.set(false);
            return res.synced_count;
          })
        );
      }),
      catchError((err) => {
        console.error('SessionService: Sync failed', err?.status, err?.message);
        this._isSyncing.set(false);
        return of(0);
      })
    );
  }

  /**
   * Get the AI-generated session summary from Context Engine.
   * Used by the eye icon in the session sidebar for quick preview.
   * Calls through Business Service so CE credentials never ship to the browser.
   */
  getSessionSummary(sessionId: string, _businessId: string): Observable<SessionSummary> {
    return this.http.get<{ success: boolean; data: SessionSummary }>(
      `${this.apiUrl}/query/session/${sessionId}/summary`
    ).pipe(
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
   * Update local session (for real-time updates before backend sync)
   */
  updateLocalSession(session: ChatSession): void {
    this._sessions.update(sessions => {
      const existing = sessions.find(s => s.id === session.id);
      if (existing) {
        // Move updated session to top (most recently active first)
        const others = sessions.filter(s => s.id !== session.id);
        return [session, ...others];
      }
      return [session, ...sessions];
    });
    this._sessionsFetchedAt = Date.now();
    this.saveToLocalStorage(this._sessions());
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
    return {
      id: s.id,
      title: s.title || 'New Chat',
      createdAt: this.parseUtcTimestamp(s.created_at || s.createdAt),
      updatedAt: this.parseUtcTimestamp(s.updated_at || s.updatedAt),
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
        traceId: m.trace_id || m.traceId
      }))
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
          messages: s.messages.map((m: any) => ({
            ...m,
            timestamp: new Date(m.timestamp)
          }))
        }));
      }
    } catch (e) {
      console.error('Failed to load sessions from localStorage:', e);
    }
    return [];
  }

  private saveToLocalStorage(sessions: ChatSession[]): void {
    try {
      // Cap local storage to most recent 20 sessions to prevent quota overflow
      const trimmed = sessions.slice(0, 20);
      localStorage.setItem(this.getStorageKey(), JSON.stringify(trimmed));
    } catch (e) {
      // QuotaExceededError — aggressively trim and retry once
      console.warn('localStorage quota exceeded, trimming sessions:', e);
      try {
        const minimal = sessions.slice(0, 5);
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

  private getStorageKey(): string {
    const user = this.authService.currentUser();
    const userId = this.toSafeStoragePart(user?.id || user?.email || 'anonymous');
    const businessId = this.toSafeStoragePart(user?.business_id || 'no_business');
    return `${STORAGE_KEY_PREFIX}:${userId}:${businessId}`;
  }

  private toSafeStoragePart(value: string): string {
    return String(value).trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
  }

  private purgeLegacyStorage(): void {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Ignore localStorage access issues
    }
  }
}
