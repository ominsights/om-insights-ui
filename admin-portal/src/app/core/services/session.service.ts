/**
 * Session Service
 * Manages chat sessions using localStorage.
 * 
 * TODO: Add backend session endpoints for cross-device sync.
 * For now, sessions are stored locally only.
 */

import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, forkJoin, BehaviorSubject, from } from 'rxjs';
import { map, switchMap, catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  toolUsed?: string;
  isLoading?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  session?: T; // session endpoints return { success: true, session: ... } from backend
  sessions?: any[];
  message?: string;
}

const STORAGE_KEY = 'om_chat_sessions';

@Injectable({
  providedIn: 'root'
})
export class SessionService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  private readonly _sessions = signal<ChatSession[]>([]);
  private readonly _isLoading = signal(false);
  private readonly _isSyncing = signal(false);

  readonly sessions = this._sessions.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isSyncing = this._isSyncing.asReadonly();

  /**
   * Load sessions from Backend, with local storage fallback
   */
  loadSessions(): Observable<ChatSession[]> {
    this._isLoading.set(true);
    // Fetch list of sessions
    return this.http.get<{success: boolean, sessions: any[]}>(`${this.apiUrl}/businesses/me/sessions`).pipe(
      catchError(() => {
        // use fallback url if needed, wait, the backend route is actually /sessions?
        // Wait, the API routes are included in user router: prefix=/sessions in session_routes.py.
        // And user router is included at /businesses/me in v1/user/__init__.py! 
        // So the path is /businesses/me/sessions
        return this.http.get<{success: boolean, sessions: any[]}>(`${this.apiUrl}/businesses/me/sessions`);
      }),
      switchMap(res => {
        if (!res.sessions || res.sessions.length === 0) {
          const localSessions = this.loadFromLocalStorage();
          this._sessions.set(localSessions);
          this._isLoading.set(false);
          return of(localSessions);
        }

        // Fetch top 10 full sessions to load messages
        const topSessions = res.sessions.slice(0, 10);
        const fetchObs = topSessions.map(s => this.getSession(s.id));
        
        return forkJoin(fetchObs).pipe(
          map(fullSessions => {
            const valid = fullSessions.filter((s): s is ChatSession => s !== null);
            this._sessions.set(valid);
            this.saveToLocalStorage(valid); // backup cache
            this._isLoading.set(false);
            return valid;
          })
        );
      }),
      catchError(err => {
        const local = this.loadFromLocalStorage();
        this._sessions.set(local);
        this._isLoading.set(false);
        return of(local);
      })
    );
  }

  /**
   * Get a single session by ID
   */
  getSession(sessionId: string): Observable<ChatSession | null> {
    return this.http.get<{success: boolean, session: any}>(`${this.apiUrl}/businesses/me/sessions/${sessionId}`).pipe(
      map(res => {
        if (res.session) {
          return this.mapBackendSession(res.session);
        }
        return null;
      }),
      catchError(() => {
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
        tool_used: m.toolUsed
      })),
      created_at: session.createdAt,
      updated_at: session.updatedAt
    };

    return this.http.put<{success: boolean, session: any}>(`${this.apiUrl}/businesses/me/sessions/${session.id}`, payload).pipe(
      map(res => {
        const updated = this.mapBackendSession(res.session);
        this.updateLocalSession(updated); // ensure UI reflects exactly
        return updated;
      }),
      catchError(() => of(session))
    );
  }

  /**
   * Create a new session in backend
   */
  createSession(title: string = 'New Chat'): Observable<ChatSession> {
    return this.http.post<{success: boolean, session: any}>(`${this.apiUrl}/businesses/me/sessions`, { title }).pipe(
      map(res => {
        const newSession = this.mapBackendSession(res.session);
        this._sessions.update(sessions => [newSession, ...sessions]);
        this.saveToLocalStorage(this._sessions());
        return newSession;
      }),
      catchError(() => {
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
    this.saveToLocalStorage(this._sessions());

    return this.http.delete(`${this.apiUrl}/businesses/me/sessions/${sessionId}`).pipe(
      map(() => true),
      catchError(() => of(true))
    );
  }

  /**
   * Sync localStorage sessions to backend
   */
  syncLocalToBackend(): Observable<number> {
    const localSessions = this.loadFromLocalStorage();
    if (localSessions.length === 0) return of(0);

    this._isSyncing.set(true);
    
    const payloads = localSessions.map(s => ({
      id: s.id,
      title: s.title,
      messages: s.messages.filter(m => !m.isLoading).map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        tool_used: m.toolUsed
      })),
      created_at: s.createdAt,
      updated_at: s.updatedAt
    }));

    return this.http.post<{success: boolean, synced_count: number}>(`${this.apiUrl}/businesses/me/sessions/sync`, payloads).pipe(
      map(res => {
        this._isSyncing.set(false);
        // Clean local storage since synced? Keeping it as fallback cache is okay
        return res.synced_count;
      }),
      catchError(() => {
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

  private mapBackendSession(s: any): ChatSession {
    return {
      id: s.id,
      title: s.title || 'New Chat',
      createdAt: new Date(s.created_at || s.createdAt),
      updatedAt: new Date(s.updated_at || s.updatedAt),
      messages: (s.messages || []).map((m: any) => ({
        id: m.id,
        role: m.role || 'user',
        content: m.content || '',
        timestamp: new Date(m.timestamp),
        toolUsed: m.tool_used || m.toolUsed
      }))
    };
  }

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
}
