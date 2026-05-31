import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../src/environments/environment';
import { RecordScopeProvider } from '../../../../src/app/core/contracts/record-scope.contract';
import { WORKSPACE_PROJECT_RECORD_SCOPE_PROVIDER } from '../../../../src/app/core/records/workspace-project-record-scope.provider';
import { RecordScopeApiService } from '../../../../src/app/core/services/record-scope-api.service';

describe('RecordScopeApiService shell record adapter', () => {
  let service: RecordScopeApiService;
  let http: HttpTestingController;

  const provider: RecordScopeProvider = {
    domain: 'legal',
    kind: 'matter',
    singularLabel: 'matter',
    pluralLabel: 'matters',
    pickerTitle: 'Select matter',
    searchPlaceholder: 'Search matters',
    emptySearchLabel: 'No matters found.',
    loadErrorLabel: 'Matters could not be loaded.',
    routeParams: {
      id: 'matter_id',
      title: 'matter_title',
      linkedDocumentCount: 'matter_documents',
    },
    api: {
      path: '/businesses/me/verticals/legal/matters',
      listKey: 'matters',
      searchParam: 'q',
      pageParam: 'page',
      pageSizeParam: 'page_size',
      defaultPageSize: 20,
    },
    suggestedPrompts: [{ icon: 'briefcase', text: 'Summarize this matter' }],
    responseScopeKey: 'record_scope',
    toDescriptor: record => {
      const value = record as { id?: string; title?: string };
      return value.id && value.title
        ? {
            domain: 'legal',
            kind: 'matter',
            id: value.id,
            title: value.title,
            linkedDocumentCount: 0,
            suggestedPrompts: [{ icon: 'briefcase', text: 'Summarize this matter' }],
          }
        : null;
    },
    descriptorFromRouteParam: () => null,
    coverageLabel: scope => scope.title,
    responseCoverageLabel: () => null,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [RecordScopeApiService] });
    service = TestBed.inject(RecordScopeApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('calls only the provider Business Service route and trims search text', () => {
    let result: any = null;
    service.listRecords(provider, { q: '  injunction  ', page: 3, pageSize: 10 })
      .subscribe(value => { result = value; });

    const request = http.expectOne(req => req.url === `${environment.apiUrl}/businesses/me/verticals/legal/matters`);
    expect(request.request.params.get('q')).toBe('injunction');
    expect(request.request.params.get('page')).toBe('3');
    expect(request.request.params.get('page_size')).toBe('10');

    request.flush({
      success: true,
      data: {
        matters: [
          { id: 'matter_1', title: 'ABC v XYZ' },
          { id: '', title: 'Missing id' },
        ],
        total: 2,
      },
    });

    expect(result.records).toEqual([
      expect.objectContaining({ id: 'matter_1', title: 'ABC v XYZ', kind: 'matter' }),
    ]);
    expect(result.total).toBe(2);
  });

  it('maps array responses without inventing totals', () => {
    let result: any = null;
    service.listRecords(provider).subscribe(value => { result = value; });

    http.expectOne(`${environment.apiUrl}/businesses/me/verticals/legal/matters?page=1&page_size=20`)
      .flush({
        success: true,
        data: [
          { id: 'matter_1', title: 'First' },
          { id: 'matter_2', title: 'Second' },
        ],
      });

    expect(result.records.map((record: any) => record.id)).toEqual(['matter_1', 'matter_2']);
    expect(result.total).toBe(2);
  });
});

describe('WORKSPACE_PROJECT_RECORD_SCOPE_PROVIDER', () => {
  it('maps workspace projects into generic record descriptors', () => {
    const descriptor = WORKSPACE_PROJECT_RECORD_SCOPE_PROVIDER.toDescriptor({
      id: 'project_1',
      name: 'Client onboarding',
      documents: [{ document_id: 'doc_1' }, { document_id: 'doc_2' }],
    });

    expect(descriptor).toEqual(expect.objectContaining({
      domain: 'workspace',
      kind: 'project',
      id: 'project_1',
      title: 'Client onboarding',
      linkedDocumentCount: 2,
    }));
  });

  it('builds route descriptors and coverage labels without legal-specific wording', () => {
    const descriptor = WORKSPACE_PROJECT_RECORD_SCOPE_PROVIDER.descriptorFromRouteParam(name => ({
      project_id: 'project_1',
      project_title: '',
      project_documents: '2',
    })[name] ?? null);

    expect(descriptor?.title).toBe('this project');
    expect(WORKSPACE_PROJECT_RECORD_SCOPE_PROVIDER.coverageLabel(descriptor!)).toBe('2 project documents available');
    expect(WORKSPACE_PROJECT_RECORD_SCOPE_PROVIDER.responseCoverageLabel({
      linked_document_count: 1,
      source_types: ['record_details', 'record_documents'],
    })).toBe('Answered from project details and 1 linked project document');
  });
});
