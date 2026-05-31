import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../src/environments/environment';
import { IdentityScopeService } from '../../../../src/app/core/services/identity-scope.service';
import { SubscriptionService } from '../../../../src/app/core/services/subscription.service';
import { ToolService } from '../../../../src/app/core/services/tool.service';
import { FakeIdentityScope } from '../../support/fakes/fake-identity-scope';
import { FakeSubscriptionService } from '../../support/fakes/fake-subscription-service';
import { customToolDraft, tool, toolCatalogResponse } from '../../support/builders/tool-builders';

describe('ToolService catalog cache and invalidation', () => {
  let service: ToolService;
  let http: HttpTestingController;
  let subscription: FakeSubscriptionService;

  beforeEach(() => {
    subscription = new FakeSubscriptionService();
    TestBed.configureTestingModule({
      providers: [
        ToolService,
        { provide: IdentityScopeService, useValue: new FakeIdentityScope() },
        { provide: SubscriptionService, useValue: subscription },
      ],
    });
    service = TestBed.inject(ToolService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('dedupes in-flight catalog requests and serves fresh cached catalog responses', () => {
    const firstResults: any[] = [];
    const secondResults: any[] = [];
    service.getToolCatalog().subscribe(result => firstResults.push(result));
    service.getToolCatalog().subscribe(result => secondResults.push(result));

    const request = http.expectOne(`${environment.apiUrl}/businesses/me/tool-catalog`);
    request.flush(toolCatalogResponse([tool({ tool_id: 'tool_cached' })]));

    expect(firstResults[0].tools[0].tool_id).toBe('tool_cached');
    expect(secondResults[0].tools[0].tool_id).toBe('tool_cached');

    let cached: any = null;
    service.getToolCatalog().subscribe(result => { cached = result; });
    expect(cached.tools[0].tool_id).toBe('tool_cached');
    http.expectNone(`${environment.apiUrl}/businesses/me/tool-catalog`);
  });

  it('bypasses catalog cache on force refresh and after plan changes', () => {
    service.getToolCatalog().subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/tool-catalog`)
      .flush(toolCatalogResponse([tool({ tool_id: 'tool_1' })]));

    service.getToolCatalog(undefined, { forceRefresh: true }).subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/tool-catalog`)
      .flush(toolCatalogResponse([tool({ tool_id: 'tool_2' })]));

    subscription.emitPlanChange();

    service.getToolCatalog().subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/tool-catalog`)
      .flush(toolCatalogResponse([tool({ tool_id: 'tool_after_plan' })]));
  });

  it('emits catalog invalidation after custom-tool publish, delete, and toggle mutations', () => {
    let invalidations = 0;
    const toolIdsAtInvalidation: string[][] = [];
    service.toolCatalogInvalidated$.subscribe(() => {
      invalidations += 1;
      toolIdsAtInvalidation.push(service.customTools().map(item => item.tool_id));
    });

    service.getCustomTools({ forceRefresh: true }).subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/custom-tools`).flush({
      success: true,
      data: [],
      total: 0,
      limit: 3,
      remaining: 2,
      authoring_enabled: true,
      business_tier: 'free',
    });

    service.getCustomToolDrafts({ forceRefresh: true }).subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/custom-tool-drafts`).flush({
      success: true,
      data: [customToolDraft()],
    });

    service.publishCustomToolDraft('draft_1').subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/custom-tool-drafts/draft_1/publish`).flush({
      success: true,
      data: tool({ tool_id: 'custom_1', source: 'custom' }),
    });

    expect(invalidations).toBe(1);
    expect(toolIdsAtInvalidation[0]).toEqual(['custom_1']);
    expect(service.customToolRemaining()).toBe(1);
    expect(service.customTools().map(item => item.tool_id)).toEqual(['custom_1']);

    service.toggleCustomTool('custom_1').subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/custom-tools/custom_1/toggle`).flush({
      success: true,
      message: 'toggled',
      data: tool({ tool_id: 'custom_1', source: 'custom', enabled: false }),
    });

    service.deleteCustomTool('custom_1').subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/custom-tools/custom_1`).flush({
      success: true,
      message: 'deleted',
    });

    expect(invalidations).toBe(3);
    expect(toolIdsAtInvalidation[1]).toEqual(['custom_1']);
    expect(toolIdsAtInvalidation[2]).toEqual([]);
    expect(service.customTools()).toEqual([]);
    expect(service.customToolRemaining()).toBe(2);
  });

  it('does not mutate custom-tool state when publish fails', () => {
    service.getCustomToolDrafts({ forceRefresh: true }).subscribe();
    http.expectOne(`${environment.apiUrl}/businesses/me/custom-tool-drafts`).flush({
      success: true,
      data: [customToolDraft()],
    });

    service.publishCustomToolDraft('draft_1').subscribe({ error: () => undefined });
    http.expectOne(`${environment.apiUrl}/businesses/me/custom-tool-drafts/draft_1/publish`)
      .flush({ detail: 'failed' }, { status: 503, statusText: 'Unavailable' });

    expect(service.customTools()).toEqual([]);
    expect(service.customToolDrafts()[0].status).toBe('draft');
  });
});
