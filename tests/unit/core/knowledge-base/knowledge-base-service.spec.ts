import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../src/environments/environment';
import { IdentityScopeService } from '../../../../src/app/core/services/identity-scope.service';
import { KnowledgeBaseService } from '../../../../src/app/core/services/knowledge-base.service';
import { FakeIdentityScope } from '../../support/fakes/fake-identity-scope';
import { kbEntry, paginatedKb } from '../../support/builders/kb-builders';

describe('KnowledgeBaseService list cache and invalidation', () => {
  let service: KnowledgeBaseService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        KnowledgeBaseService,
        { provide: IdentityScopeService, useValue: new FakeIdentityScope() },
      ],
    });
    service = TestBed.inject(KnowledgeBaseService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('uses deterministic list cache keys regardless of parameter order', () => {
    let first: any = null;
    service.listEntries({ page: 1, search: 'memo' }).subscribe(result => { first = result; });
    http.expectOne(req =>
      req.url === `${environment.apiUrl}/businesses/me/knowledge-base`
      && req.params.get('page') === '1'
      && req.params.get('search') === 'memo'
    ).flush({ success: true, data: paginatedKb([kbEntry({ entry_id: 'kb_cached' })]) });

    let cached: any = null;
    service.listEntries({ search: 'memo', page: 1 }).subscribe(result => { cached = result; });

    expect(first.items[0].entry_id).toBe('kb_cached');
    expect(cached.items[0].entry_id).toBe('kb_cached');
    http.expectNone(`${environment.apiUrl}/businesses/me/knowledge-base`);
  });

  it('emits kbInvalidated only after successful mutations', () => {
    let invalidations = 0;
    service.kbInvalidated$.subscribe(() => { invalidations += 1; });

    service.createEntry({
      entry_type: 'guidance',
      title: 'Broken',
      content: 'Broken',
    }).subscribe({ error: () => undefined });
    http.expectOne(`${environment.apiUrl}/businesses/me/knowledge-base`)
      .flush({ detail: 'failed' }, { status: 503, statusText: 'Unavailable' });
    expect(invalidations).toBe(0);

    service.createEntry({
      entry_type: 'guidance',
      title: 'Good',
      content: 'Good',
    }).subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/knowledge-base`)
      .flush({ success: true, data: kbEntry({ entry_id: 'kb_created' }) });
    expect(invalidations).toBe(1);

    service.toggleEntry('kb_created').subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/knowledge-base/kb_created/toggle`)
      .flush({ success: true, data: kbEntry({ entry_id: 'kb_created', is_active: false }) });

    service.deleteEntry('kb_created').subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/knowledge-base/kb_created`)
      .flush({ success: true, data: undefined });

    expect(invalidations).toBe(3);
  });

  it('sends style extraction through Business Service without prompt assembly', () => {
    service.extractStyle({ document_text: 'Use numbered clauses.', document_title: 'Template' }).subscribe();

    const request = http.expectOne(`${environment.apiUrl}/businesses/me/knowledge-base/extract-style`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      document_text: 'Use numbered clauses.',
      document_title: 'Template',
    });
    expect(request.request.body.prompt).toBeUndefined();
    request.flush({ success: true, data: { entries: [] } });
  });
});
