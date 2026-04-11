/**
 * Knowledge Base Service
 *
 * Manages KB entries (templates, style guides, instructions, preferences)
 * that shape AI outputs for a business.
 *
 * Endpoints: /v1/businesses/me/knowledge-base/*
 * Pattern: Same as business.service.ts — HttpClient + environment.apiUrl
 */
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '@env';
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

@Injectable({ providedIn: 'root' })
export class KnowledgeBaseService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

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
    let httpParams = new HttpParams();
    if (params.entry_type) httpParams = httpParams.set('entry_type', params.entry_type);
    if (params.scope) httpParams = httpParams.set('scope', params.scope);
    if (params.is_active !== undefined) httpParams = httpParams.set('is_active', String(params.is_active));
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.page) httpParams = httpParams.set('page', String(params.page));
    if (params.page_size) httpParams = httpParams.set('page_size', String(params.page_size));
    if (params.sort_by) httpParams = httpParams.set('sort_by', params.sort_by);
    if (params.sort_order) httpParams = httpParams.set('sort_order', params.sort_order);

    return this.http.get<ApiResponse<PaginatedResponse<KBEntry>>>(
      `${this.apiUrl}/businesses/me/knowledge-base`,
      { params: httpParams }
    ).pipe(
      map(res => res.data)
    );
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
      map(res => res.data)
    );
  }
}
