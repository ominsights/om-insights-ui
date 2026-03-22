/**
 * Session Service
 * Manages chat sessions using localStorage.
 * 
 * TODO: Add backend session endpoints for cross-device sync.
 * For now, sessions are stored locally only.
 */

import { Injectable, signal } from '@angular/core';
import { Observable, of } from 'rxjs';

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

const STORAGE_KEY = 'om_chat_sessions';

@Injectable({
  providedIn: 'root'
})
export class SessionService {
  private readonly _sessions = signal<ChatSession[]>([]);
  private readonly _isLoading = signal(false);
  private readonly _isSyncing = signal(false);

  readonly sessions = this._sessions.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isSyncing = this._isSyncing.asReadonly();

  /**
   * Load sessions from localStorage
   * Backend session endpoints not yet implemented - using local storage only
   */
  loadSessions(): Observable<ChatSession[]> {
    this._isLoading.set(true);
    const localSessions = this.loadFromLocalStorage();
    this._sessions.set(localSessions);
    this._isLoading.set(false);
    return of(localSessions);
  }

  /**
   * Get a single session by ID from local storage
   */
  getSession(sessionId: string): Observable<ChatSession | null> {
    const sessions = this.loadFromLocalStorage();
    const session = sessions.find(s => s.id === sessionId) || null;
    return of(session);
  }

  /**
   * Save session to localStorage
   * Backend session endpoints not yet implemented
   */
  saveSession(session: ChatSession): Observable<ChatSession> {
    this._sessions.update(sessions =>
      sessions.map(s => s.id === session.id ? session : s)
    );
    this.saveToLocalStorage(this._sessions());
    return of(session);
  }

  /**
   * Create a new session (localStorage only)
   */
  createSession(title: string = 'New Chat'): Observable<ChatSession> {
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
  }

  /**
   * Delete a session (localStorage only)
   */
  deleteSession(sessionId: string): Observable<boolean> {
    this._sessions.update(sessions => sessions.filter(s => s.id !== sessionId));
    this.saveToLocalStorage(this._sessions());
    return of(true);
  }

  /**
   * Sync localStorage sessions — no-op until backend endpoints exist
   */
  syncLocalToBackend(): Observable<number> {
    return of(0);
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
}
