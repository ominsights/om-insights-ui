import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../src/environments/environment';
import { DomainCatalogService } from '../../../../src/app/core/services/domain-catalog.service';

describe('DomainCatalogService backend-owned catalog', () => {
  let service: DomainCatalogService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [DomainCatalogService] });
    service = TestBed.inject(DomainCatalogService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('dedupes in-flight loads and does not use an Angular fallback catalog', () => {
    const firstResults: any[] = [];
    const secondResults: any[] = [];
    service.load().subscribe(result => firstResults.push(result));
    service.load().subscribe(result => secondResults.push(result));

    http.expectOne(`${environment.apiUrl}/businesses/domain-catalog`).flush({
      success: true,
      data: {
        domains: [
          { id: 'legal', name: 'Legal', icon: 'Scale', subdomains: [] },
        ],
      },
    });

    expect(firstResults[0].domains[0].id).toBe('legal');
    expect(secondResults[0].domains[0].id).toBe('legal');
    expect(service.domainName('unknown')).toBe('unknown');
  });
});
