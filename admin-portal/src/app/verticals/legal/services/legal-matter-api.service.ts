import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiResponse } from '@core/models/api.model';
import { environment } from '@env';
import {
  CreateLegalMatterPayload,
  LegalMatter,
  LegalMatterListParams,
  LegalMatterListResponse,
  UpdateLegalMatterPayload,
} from '../models/legal-matter.model';

@Injectable()
export class LegalMatterApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/businesses/me/verticals/legal`;

  listMatters(params: LegalMatterListParams = {}): Observable<LegalMatterListResponse> {
    let httpParams = new HttpParams()
      .set('page', String(params.page ?? 1))
      .set('page_size', String(params.page_size ?? 25));

    if (params.status) {
      httpParams = httpParams.set('status', params.status);
    }
    if (params.q?.trim()) {
      httpParams = httpParams.set('q', params.q.trim());
    }

    return this.http
      .get<ApiResponse<LegalMatterListResponse>>(`${this.apiUrl}/matters`, { params: httpParams })
      .pipe(map(response => response.data));
  }

  createMatter(payload: CreateLegalMatterPayload): Observable<LegalMatter> {
    return this.http
      .post<ApiResponse<{ matter: LegalMatter }>>(`${this.apiUrl}/matters`, payload)
      .pipe(map(response => response.data.matter));
  }

  getMatter(matterId: string): Observable<LegalMatter> {
    return this.http
      .get<ApiResponse<{ matter: LegalMatter }>>(`${this.apiUrl}/matters/${matterId}`)
      .pipe(map(response => response.data.matter));
  }

  updateMatter(matterId: string, payload: UpdateLegalMatterPayload): Observable<LegalMatter> {
    return this.http
      .patch<ApiResponse<{ matter: LegalMatter }>>(`${this.apiUrl}/matters/${matterId}`, payload)
      .pipe(map(response => response.data.matter));
  }

  deleteMatter(matterId: string): Observable<void> {
    return this.http
      .delete<ApiResponse<{ matter_id: string }>>(`${this.apiUrl}/matters/${matterId}`)
      .pipe(map(() => void 0));
  }
}
