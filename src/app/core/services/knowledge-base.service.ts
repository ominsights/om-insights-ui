/**
 * Knowledge Base Service
 *
 * Manages KB entries (templates, style guides, instructions, preferences)
 * that shape AI outputs for a business.
 *
 * Endpoints: /v1/businesses/me/knowledge-base/*
 * Pattern: Same as business.service.ts — HttpClient + environment.apiUrl
 */
import { Injectable, effect, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { finalize, map, shareReplay, takeUntil, tap } from 'rxjs/operators';
import { environment } from '@env';
import { KB_LIST_CACHE_TTL_MS } from '@core/constants/cache.constants';
import { IdentityScopeService } from './identity-scope.service';
import {
  KBEntry,
  CreateKBEntryRequest,
  UpdateKBEntryRequest,
  KBStats,
  PaginatedResponse,
  StyleExtractionRequest,
  StyleExtractionResult,
} from '../models';

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

interface CacheEntry<T> {
  value: T;
  fetchedAt: number;
}

@Injectable({ providedIn: 'root' })
export class KnowledgeBaseService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;
  private readonly identityScope = inject(IdentityScopeService);
  private readonly listCache = new Map<string, CacheEntry<PaginatedResponse<KBEntry>>>();
  private readonly listRequests = new Map<string, Observable<PaginatedResponse<KBEntry>>>();
  private readonly kbInvalidatedSubject = new Subject<void>();
  private activeScopeKey = '';
  readonly kbInvalidated$ = this.kbInvalidatedSubject.asObservable();

  constructor() {
    this.activeScopeKey = this.identityScope.scopeKey();
    effect(() => {
      const nextScope = this.identityScope.scopeKey();
      if (nextScope === this.activeScopeKey) {
        return;
      }
      this.activeScopeKey = nextScope;
      this.clearListCache();
    });
  }

  /**
   * List KB entries with filtering and pagination.
   */
  listEntries(params: {
    entry_type?: string;
    scope?: string;
    is_active?: boolean;
    search?: string;
    page?: number;
    page_size?: number;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
  } = {}): Observable<PaginatedResponse<KBEntry>> {
    const cacheKey = this.listCacheKey(params);
    const cached = this.listCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < KB_LIST_CACHE_TTL_MS) {
      return new Observable<PaginatedResponse<KBEntry>>(subscriber => {
        subscriber.next(cached.value);
        subscriber.complete();
      });
    }
    const inFlight = this.listRequests.get(cacheKey);
    if (inFlight) {
      return inFlight;
    }

    const scope = this.identityScope.capture();
    let httpParams = new HttpParams();
    if (params.entry_type) httpParams = httpParams.set('entry_type', params.entry_type);
    if (params.scope) httpParams = httpParams.set('scope', params.scope);
    if (params.is_active !== undefined) httpParams = httpParams.set('is_active', String(params.is_active));
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.page) httpParams = httpParams.set('page', String(params.page));
    if (params.page_size) httpParams = httpParams.set('page_size', String(params.page_size));
    if (params.sort_by) httpParams = httpParams.set('sort_by', params.sort_by);
    if (params.sort_order) httpParams = httpParams.set('sort_order', params.sort_order);

    const request$ = this.http.get<ApiResponse<PaginatedResponse<KBEntry>>>(
      `${this.apiUrl}/businesses/me/knowledge-base`,
      { params: httpParams }
    ).pipe(
      takeUntil(this.identityScope.cancelWhenChanged(scope)),
      map(res => res.data),
      tap(data => {
        if (this.identityScope.isCurrent(scope)) {
          this.listCache.set(cacheKey, { value: data, fetchedAt: Date.now() });
        }
      }),
      finalize(() => this.listRequests.delete(cacheKey)),
      shareReplay({ bufferSize: 1, refCount: true })
    );

    this.listRequests.set(cacheKey, request$);
    return request$;
  }

  /**
   * Get a single KB entry with full content.
   */
  getEntry(entryId: string): Observable<KBEntry> {
    return this.http.get<ApiResponse<KBEntry>>(
      `${this.apiUrl}/businesses/me/knowledge-base/${entryId}`
    ).pipe(
      map(res => res.data)
    );
  }

  /**
   * Create a new KB entry.
   */
  createEntry(request: CreateKBEntryRequest): Observable<KBEntry> {
    return this.http.post<ApiResponse<KBEntry>>(
      `${this.apiUrl}/businesses/me/knowledge-base`,
      request
    ).pipe(
      tap(() => this.clearListCache()),
      map(res => res.data)
    );
  }

  /**
   * Update an existing KB entry.
   */
  updateEntry(entryId: string, request: UpdateKBEntryRequest): Observable<KBEntry> {
    return this.http.put<ApiResponse<KBEntry>>(
      `${this.apiUrl}/businesses/me/knowledge-base/${entryId}`,
      request
    ).pipe(
      tap(() => this.clearListCache()),
      map(res => res.data)
    );
  }

  /**
   * Toggle a KB entry's active state.
   */
  toggleEntry(entryId: string): Observable<KBEntry> {
    return this.http.post<ApiResponse<KBEntry>>(
      `${this.apiUrl}/businesses/me/knowledge-base/${entryId}/toggle`,
      {}
    ).pipe(
      tap(() => this.clearListCache()),
      map(res => res.data)
    );
  }

  /**
   * Delete a KB entry.
   */
  deleteEntry(entryId: string): Observable<void> {
    return this.http.delete<ApiResponse<void>>(
      `${this.apiUrl}/businesses/me/knowledge-base/${entryId}`
    ).pipe(
      tap(() => this.clearListCache()),
      map(() => void 0)
    );
  }

  /**
   * Get knowledge base usage statistics.
   */
  getStats(): Observable<KBStats> {
    return this.http.get<ApiResponse<KBStats>>(
      `${this.apiUrl}/businesses/me/knowledge-base/stats`
    ).pipe(
      map(res => res.data)
    );
  }

  /**
   * Extract style rules from a document via the StyleExtractor.
   */
  extractStyle(request: StyleExtractionRequest): Observable<StyleExtractionResult> {
    return this.http.post<ApiResponse<StyleExtractionResult>>(
      `${this.apiUrl}/businesses/me/knowledge-base/extract-style`,
      request
    ).pipe(
      tap(() => this.clearListCache()),
      map(res => res.data)
    );
  }

  private listCacheKey(params: Record<string, unknown>): string {
    return JSON.stringify(
      Object.keys(params)
        .filter(key => params[key] !== undefined)
        .sort()
        .reduce<Record<string, unknown>>((normalized, key) => {
          normalized[key] = params[key];
          return normalized;
        }, {})
    );
  }

  private clearListCache(): void {
    this.listCache.clear();
    this.listRequests.clear();
    this.kbInvalidatedSubject.next();
  }
}
