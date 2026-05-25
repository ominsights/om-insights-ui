/**
 * Record Scope API Service
 * Generic Ask AI picker adapter for vertical-owned records. It calls the
 * provider's Business Service list endpoint and maps vertical records into
 * RecordScopeDescriptor objects for Owner Chat without importing vertical models.
 */

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '@env';
import { ApiResponse } from '@core/models/api.model';
import {
  RecordScopeDescriptor,
  RecordScopeListResult,
  RecordScopeProvider,
  RecordScopeSearchParams,
} from '@core/contracts/record-scope.contract';

@Injectable({ providedIn: 'root' })
export class RecordScopeApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  listRecords(
    provider: RecordScopeProvider,
    params: RecordScopeSearchParams = {}
  ): Observable<RecordScopeListResult> {
    let httpParams = new HttpParams()
      .set(provider.api.pageParam, String(params.page ?? 1))
      .set(provider.api.pageSizeParam, String(params.pageSize ?? provider.api.defaultPageSize));

    if (params.q?.trim()) {
      httpParams = httpParams.set(provider.api.searchParam, params.q.trim());
    }

    return this.http
      .get<ApiResponse<Record<string, unknown> | unknown[]>>(`${this.apiUrl}${provider.api.path}`, { params: httpParams })
      .pipe(
        map(response => {
          const data = response.data || {};
          const rawRecords = Array.isArray(data)
            ? data
            : (data as Record<string, unknown>)[provider.api.listKey];
          const records = Array.isArray(rawRecords)
            ? rawRecords
                .map(record => provider.toDescriptor(record))
                .filter((record): record is RecordScopeDescriptor => !!record)
            : [];

          return {
            records,
            total: Array.isArray(data) ? records.length : this.readTotal(data as Record<string, unknown>),
          };
        })
      );
  }

  private readTotal(data: Record<string, unknown>): number | undefined {
    const total = data['total'];
    return typeof total === 'number' ? total : undefined;
  }
}
