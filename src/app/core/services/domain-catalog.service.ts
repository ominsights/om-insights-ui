/**
 * Domain Catalog Service
 *
 * Loads the backend-owned vertical/domain catalog for registration and Shell
 * display metadata. This replaces direct owner/workspace imports of hardcoded
 * domain arrays.
 */

import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, finalize, map, shareReplay, tap } from 'rxjs/operators';
import { environment } from '@env';
import { DomainCatalog, DomainDescriptor } from '@core/models/domain-catalog.model';

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

@Injectable({ providedIn: 'root' })
export class DomainCatalogService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  private readonly _domains = signal<DomainDescriptor[]>([]);
  private readonly _isLoading = signal(false);
  private readonly _loaded = signal(false);
  private readonly _error = signal<string | null>(null);
  private request$: Observable<DomainCatalog> | null = null;

  readonly domains = this._domains.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly loaded = this._loaded.asReadonly();
  readonly error = this._error.asReadonly();

  load(options: { forceRefresh?: boolean } = {}): Observable<DomainCatalog> {
    if (this._loaded() && !options.forceRefresh) {
      return of({ domains: this._domains() });
    }

    if (this.request$ && !options.forceRefresh) {
      return this.request$;
    }

    this._isLoading.set(true);
    this._error.set(null);

    this.request$ = this.http.get<ApiResponse<DomainCatalog>>(
      `${this.apiUrl}/businesses/domain-catalog`
    ).pipe(
      map(response => response.data),
      tap(catalog => {
        this._domains.set(catalog.domains || []);
        this._loaded.set(true);
      }),
      catchError(error => {
        this._error.set('Could not load business domains. Please try again.');
        return throwError(() => error);
      }),
      finalize(() => {
        this._isLoading.set(false);
        this.request$ = null;
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );

    return this.request$;
  }

  getDomain(domainId: string | null | undefined): DomainDescriptor | undefined {
    if (!domainId) return undefined;
    return this._domains().find(domain => domain.id === domainId);
  }

  domainName(domainId: string | null | undefined): string {
    if (!domainId) return '';
    return this.getDomain(domainId)?.name || domainId;
  }

  subdomainName(domainId: string | null | undefined, subdomainId: string | null | undefined): string {
    if (!subdomainId) return '';
    const domain = this.getDomain(domainId);
    return domain?.subdomains.find(subdomain => subdomain.id === subdomainId)?.name || subdomainId;
  }

  domainIcon(domainId: string | null | undefined): string {
    if (!domainId) return '🏢';
    return this.getDomain(domainId)?.icon || '🏢';
  }
}
