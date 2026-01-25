/**
 * Enrichment Service
 * Handles AI enrichment status polling and actions
 */

import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { EnrichmentData } from '../models/business.model';
import { ApiResponse } from '../models/api.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class EnrichmentService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  /**
   * Get current enrichment status for user's business
   */
  getEnrichment(): Observable<EnrichmentData> {
    return this.http.get<ApiResponse<{ enrichment: EnrichmentData }>>(`${this.apiUrl}/businesses/me/enrichment`).pipe(
      map(response => response.data?.enrichment || response.data as unknown as EnrichmentData)
    );
  }

  /**
   * Retry failed enrichment
   */
  retryEnrichment(): Observable<void> {
    return this.http.post<ApiResponse<void>>(`${this.apiUrl}/businesses/me/enrichment/retry`, {}).pipe(
      map(() => void 0)
    );
  }

  /**
   * Approve enrichment and go live
   */
  goLive(): Observable<void> {
    return this.http.post<ApiResponse<void>>(`${this.apiUrl}/businesses/me/go-live`, {}).pipe(
      map(() => void 0)
    );
  }

  /**
   * Update enriched data before going live
   */
  updateEnrichment(data: Partial<EnrichmentData>): Observable<EnrichmentData> {
    return this.http.put<ApiResponse<{ enrichment: EnrichmentData }>>(`${this.apiUrl}/businesses/me/enrichment`, data).pipe(
      map(response => response.data?.enrichment || response.data as unknown as EnrichmentData)
    );
  }
}
