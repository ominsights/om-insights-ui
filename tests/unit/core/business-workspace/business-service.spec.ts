import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../src/environments/environment';
import { AuthService } from '../../../../src/app/core/services/auth.service';
import { BusinessService } from '../../../../src/app/core/services/business.service';
import { IdentityScopeService } from '../../../../src/app/core/services/identity-scope.service';
import { FakeAuthService } from '../../support/fakes/fake-auth-service';
import { FakeIdentityScope } from '../../support/fakes/fake-identity-scope';

describe('BusinessService workspace adapter', () => {
  let service: BusinessService;
  let http: HttpTestingController;
  let auth: FakeAuthService;

  beforeEach(() => {
    auth = new FakeAuthService();
    TestBed.configureTestingModule({
      providers: [
        BusinessService,
        { provide: AuthService, useValue: auth },
        { provide: IdentityScopeService, useValue: new FakeIdentityScope() },
      ],
    });
    service = TestBed.inject(BusinessService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('loads the current business only when authenticated and maps the current BS envelope', () => {
    auth.setUser(null);
    let missingAuth: any = 'not-called';
    service.getMyBusiness().subscribe(result => { missingAuth = result; });
    expect(missingAuth).toBeNull();
    http.expectNone(`${environment.apiUrl}/businesses/me`);

    auth.setUser({ id: 'user_1', email: 'owner@example.com', name: 'Owner', role: 'business_owner' as any, business_id: 'business_1', is_verified: true, created_at: 'now' });
    let business: any = null;
    service.getMyBusiness().subscribe(result => { business = result; });

    http.expectOne(`${environment.apiUrl}/businesses/me`).flush({
      success: true,
      data: { business_id: 'business_1', business_name: 'Firm' },
    });

    expect(business.business_id).toBe('business_1');

    let cached: any = null;
    service.getMyBusiness().subscribe(result => { cached = result; });
    expect(cached.business_name).toBe('Firm');
    http.expectNone(`${environment.apiUrl}/businesses/me`);
  });

  it('maps missing current business to null without throwing', () => {
    let business: any = 'not-called';
    service.getMyBusiness({ forceRefresh: true }).subscribe(result => { business = result; });

    http.expectOne(`${environment.apiUrl}/businesses/me`)
      .flush({ detail: 'not found' }, { status: 404, statusText: 'Not Found' });

    expect(business).toBeNull();
  });

  it('registers and updates business using the current Business Service envelope only', () => {
    let registered: any = null;
    service.registerBusiness({
      business_name: 'Firm',
      domain: 'legal',
      subdomain: 'litigation',
      city: 'Hyderabad',
      area: 'Madhapur',
      phone: '9999999999',
      owner_name: 'Owner',
      website_url: 'https://firm.example',
    }).subscribe(result => { registered = result; });

    const registerRequest = http.expectOne(`${environment.apiUrl}/businesses/register`);
    expect(registerRequest.request.body).toMatchObject({
      business_name: 'Firm',
      domain: 'legal',
      subdomain: 'litigation',
      website_url: 'https://firm.example',
    });
    expect(registerRequest.request.body.website).toBeUndefined();
    expect(registerRequest.request.body.category).toBeUndefined();
    registerRequest.flush({
      success: true,
      data: {
        business_id: 'business_1',
        status: 'active',
        access_token: 'access_2',
        refresh_token: 'refresh_2',
      },
    });

    expect(registered.business).toMatchObject({
      business_id: 'business_1',
      business_name: 'Firm',
      domain: 'legal',
      subdomain: 'litigation',
      status: 'active',
    });
    expect(registered.newTokens).toEqual({ access_token: 'access_2', refresh_token: 'refresh_2' });

    let updated: any = null;
    service.updateMyBusiness({ business_name: 'Updated Firm' }).subscribe(result => { updated = result; });
    http.expectOne(`${environment.apiUrl}/businesses/me`).flush({
      success: true,
      data: { business_id: 'business_1', business_name: 'Updated Firm' },
    });

    expect(updated.business_name).toBe('Updated Firm');
  });

  it('caches documents and storage per workspace cache generation', () => {
    let documents: any = null;
    service.getDocuments(2, 5).subscribe(result => { documents = result; });
    http.expectOne(`${environment.apiUrl}/businesses/me/documents?page=2&page_size=5`)
      .flush({ success: true, data: { documents: [{ document_id: 'doc_1' }], total: 1, page: 2, page_size: 5 } });
    expect(documents.documents[0].document_id).toBe('doc_1');

    let cachedDocuments: any = null;
    service.getDocuments(2, 5).subscribe(result => { cachedDocuments = result; });
    expect(cachedDocuments.documents[0].document_id).toBe('doc_1');
    http.expectNone(`${environment.apiUrl}/businesses/me/documents?page=2&page_size=5`);

    let storage: any = null;
    service.getStorageUsage().subscribe(result => { storage = result; });
    http.expectOne(`${environment.apiUrl}/businesses/me/storage`)
      .flush({ success: true, data: { storage_used_bytes: 100, documents_count: 2 } });
    expect(storage.storage_used_bytes).toBe(100);

    service.clearCache();

    service.getDocuments(2, 5).subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/documents?page=2&page_size=5`)
      .flush({ success: true, data: { documents: [], total: 0, page: 2, page_size: 5 } });
  });

  it('uploads documents with optional project id and emits workspace invalidation after success', () => {
    let invalidations = 0;
    service.workspaceInvalidated$.subscribe(() => { invalidations += 1; });

    service.uploadDocument(new File(['content'], 'petition.pdf'), 'project_1').subscribe();

    const request = http.expectOne(`${environment.apiUrl}/businesses/me/documents`);
    expect(request.request.body.get('project_id')).toBe('project_1');
    request.flush({ success: true, data: { document_id: 'doc_1', filename: 'petition.pdf' } });

    expect(invalidations).toBe(1);
  });

  it('does not call backend for blank document search and trims real queries', () => {
    let blankResult: any = null;
    service.searchDocuments('   ').subscribe(result => { blankResult = result; });
    expect(blankResult).toEqual({ documents: [], total: 0, query: '' });
    http.expectNone(`${environment.apiUrl}/businesses/me/documents/search`);

    service.searchDocuments('  plaint  ').subscribe();
    const request = http.expectOne(`${environment.apiUrl}/businesses/me/documents/search?q=plaint`);
    expect(request.request.params.get('q')).toBe('plaint');
    request.flush({ success: true, data: { documents: [], total: 0, query: 'plaint' } });
  });

  it('emits workspace invalidation after document and project mutations', () => {
    let invalidations = 0;
    service.workspaceInvalidated$.subscribe(() => { invalidations += 1; });

    service.deleteDocument('doc_1').subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/documents/doc_1`)
      .flush({ success: true, data: undefined });

    service.createProject('Matter docs').subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/projects`)
      .flush({ success: true, data: { project_id: 'project_1', name: 'Matter docs' } });

    service.deleteProject('project_1').subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/projects/project_1`)
      .flush({ success: true, data: undefined });

    expect(invalidations).toBe(3);
  });

  it('dedupes in-flight project-with-documents requests and caches successful results', () => {
    const firstResults: any[] = [];
    const secondResults: any[] = [];

    service.getProjectsWithDocuments({ documentsLimit: 5 }).subscribe(result => firstResults.push(result));
    service.getProjectsWithDocuments({ documentsLimit: 5 }).subscribe(result => secondResults.push(result));

    http.expectOne(`${environment.apiUrl}/businesses/me/projects/with-documents?documents_limit=5`)
      .flush({ success: true, data: [{ project_id: 'project_1', name: 'Project 1' }] });

    expect(firstResults[0][0].project_id).toBe('project_1');
    expect(secondResults[0][0].project_id).toBe('project_1');

    let cached: any[] = [];
    service.getProjectsWithDocuments({ documentsLimit: 5 }).subscribe(result => { cached = result; });
    expect(cached[0].project_id).toBe('project_1');
    http.expectNone(`${environment.apiUrl}/businesses/me/projects/with-documents?documents_limit=5`);
  });
});
