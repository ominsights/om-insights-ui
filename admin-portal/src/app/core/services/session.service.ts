/**
 * Session Service
 * Handles chat session sync with backend
 * 
 * Sessions are stored in MongoDB via Business Service.
 * This service syncs localStorage sessions with backend for cross-device access.
 */

import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, forkJoin } from 'rxjs';
import { tap, map, catchError, switchMap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  toolUsed?: string;
  isLoading?: boolean;  // For UI loading state
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

interface SessionListItem {
  id: string;
  title: string;
  message_count: number;
  last_message_preview?: string;
  created_at: string;
  updated_at: string;
}

interface SessionListResponse {
  success: boolean;
  sessions: SessionListItem[];
  total: number;
}

interface SessionResponse {
  success: boolean;
  session: {
    id: string;
    title: string;
    messages: Array<{
      id: string;
      role: string;
      content: string;
      timestamp: string;
      tool_used?: string;
    }>;
    created_at: string;
    updated_at: string;
  };
}

const STORAGE_KEY = 'om_chat_sessions';

@Injectable({
  providedIn: 'root'
})
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  private readonly _sessions = signal<ChatSession[]>([]);
  private readonly _isLoading = signal(false);
  private readonly _isSyncing = signal(false);

  readonly sessions = this._sessions.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isSyncing = this._isSyncing.asReadonly();

  /**
   * Load sessions from backend
   * Falls back to localStorage if backend fails
   */
  loadSessions(): Observable<ChatSession[]> {
    this._isLoading.set(true);

    return this.http.get<SessionListResponse>(`${this.apiUrl}/businesses/sessions`).pipe(
      switchMap(response => {
        if (response.success && response.sessions.length > 0) {
          // Fetch full session details for each
          const sessionRequests = response.sessions.map(s => 
            this.getSession(s.id).pipe(catchError(() => of(null)))
          );
          return forkJoin(sessionRequests).pipe(
            map(sessions => sessions.filter((s): s is ChatSession => s !== null))
          );
        }
        // No sessions in backend, try localStorage
        return of(this.loadFromLocalStorage());
      }),
      tap(sessions => {
        this._sessions.set(sessions);
        this._isLoading.set(false);
      }),
      catchError(error => {
        console.error('Failed to load sessions from backend:', error);
        const localSessions = this.loadFromLocalStorage();
        this._sessions.set(localSessions);
        this._isLoading.set(false);
        return of(localSessions);
      })
    );
  }

  /**
   * Get a single session with full messages
   */
  getSession(sessionId: string): Observable<ChatSession> {
    return this.http.get<SessionResponse>(`${this.apiUrl}/businesses/sessions/${sessionId}`).pipe(
      map(response => this.mapSessionResponse(response.session))
    );
  }

  /**
   * Save session to backend
   */
  saveSession(session: ChatSession): Observable<ChatSession> {
    const payload = this.mapSessionToPayload(session);

    return this.http.put<SessionResponse>(
      `${this.apiUrl}/businesses/sessions/${session.id}`,
      payload
    ).pipe(
      map(response => this.mapSessionResponse(response.session)),
      tap(saved => {
        // Update local state
        this._sessions.update(sessions => 
          sessions.map(s => s.id === saved.id ? saved : s)
        );
        // Also save to localStorage as backup
        this.saveToLocalStorage(this._sessions());
      }),
      catchError(error => {
        console.error('Failed to save session to backend:', error);
        // Save to localStorage as fallback
        this.saveToLocalStorage(this._sessions());
        return of(session);
      })
    );
  }

  /**
   * Create a new session
   */
  createSession(title: string = 'New Chat'): Observable<ChatSession> {
    return this.http.post<SessionResponse>(
      `${this.apiUrl}/businesses/sessions`,
      { title }
    ).pipe(
      map(response => this.mapSessionResponse(response.session)),
      tap(session => {
        this._sessions.update(sessions => [session, ...sessions]);
        this.saveToLocalStorage(this._sessions());
      }),
      catchError(error => {
        console.error('Failed to create session in backend:', error);
        // Create locally
        const now = new Date();
        const session: ChatSession = {
          id: `session_${Date.now()}`,
          title,
          messages: [],
          createdAt: now,
          updatedAt: now
        };
        this._sessions.update(sessions => [session, ...sessions]);
        this.saveToLocalStorage(this._sessions());
        return of(session);
      })
    );
  }

  /**
   * Delete a session
   */
  deleteSession(sessionId: string): Observable<boolean> {
    return this.http.delete<{ success: boolean }>(
      `${this.apiUrl}/businesses/sessions/${sessionId}`
    ).pipe(
      map(response => response.success),
      tap(success => {
        if (success) {
          this._sessions.update(sessions => sessions.filter(s => s.id !== sessionId));
          this.saveToLocalStorage(this._sessions());
        }
      }),
      catchError(error => {
        console.error('Failed to delete session from backend:', error);
        // Delete locally anyway
        this._sessions.update(sessions => sessions.filter(s => s.id !== sessionId));
        this.saveToLocalStorage(this._sessions());
        return of(true);
      })
    );
  }

  /**
   * Sync localStorage sessions to backend
   * Called on login to merge local sessions with backend
   */
  syncLocalToBackend(): Observable<number> {
    const localSessions = this.loadFromLocalStorage();
    
    if (localSessions.length === 0) {
      return of(0);
    }

    this._isSyncing.set(true);

    const payload = localSessions.map(s => this.mapSessionToPayload(s));

    return this.http.post<{ success: boolean; synced_count: number }>(
      `${this.apiUrl}/businesses/sessions/sync`,
      payload
    ).pipe(
      map(response => response.synced_count),
      tap(count => {
        this._isSyncing.set(false);
        if (count > 0) {
          // Clear localStorage after successful sync
          // Backend is now source of truth
          console.log(`Synced ${count} sessions to backend`);
        }
      }),
      catchError(error => {
        console.error('Failed to sync sessions to backend:', error);
        this._isSyncing.set(false);
        return of(0);
      })
    );
  }

  /**
   * Update local session (for real-time updates before backend sync)
   */
  updateLocalSession(session: ChatSession): void {
    this._sessions.update(sessions => {
      const existing = sessions.find(s => s.id === session.id);
      if (existing) {
        return sessions.map(s => s.id === session.id ? session : s);
      }
      return [session, ...sessions];
    });
    this.saveToLocalStorage(this._sessions());
  }

  // ============================================================================
  // Private Helpers
  // ============================================================================

  private loadFromLocalStorage(): ChatSession[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    } catch (e) {
      console.error('Failed to save sessions to localStorage:', e);
    }
  }

  private mapSessionResponse(data: any): ChatSession {
    return {
      id: data.id,
      title: data.title,
      messages: (data.messages || []).map((m: any) => ({
        id: m.id,
        role: m.role as 'user' | 'assistant',
        content: m.content,
        timestamp: new Date(m.timestamp),
        toolUsed: m.tool_used
      })),
      createdAt: new Date(data.created_at),
      updatedAt: new Date(data.updated_at)
    };
  }

  private mapSessionToPayload(session: ChatSession): any {
    // Filter out loading messages - they shouldn't be persisted
    const persistableMessages = session.messages.filter(m => !m.isLoading);
    
    return {
      id: session.id,
      title: session.title,
      messages: persistableMessages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp.toISOString(),
        tool_used: m.toolUsed
      })),
      created_at: session.createdAt.toISOString(),
      updated_at: session.updatedAt.toISOString()
    };
  }
}
