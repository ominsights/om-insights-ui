import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';

import { environment } from '../../../../src/environments/environment';
import { IdentityScopeService } from '../../../../src/app/core/services/identity-scope.service';
import { SubscriptionService } from '../../../../src/app/core/services/subscription.service';
import { FakeIdentityScope } from '../../support/fakes/fake-identity-scope';

describe('SubscriptionService backend-driven plan state', () => {
  let service: SubscriptionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        SubscriptionService,
        { provide: IdentityScopeService, useValue: new FakeIdentityScope() },
      ],
    });
    service = TestBed.inject(SubscriptionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('maps missing subscription to null but surfaces other backend errors', () => {
    let missing: any = 'not-called';
    service.loadSnapshot().subscribe(result => { missing = result; });
    http.expectOne(`${environment.apiUrl}/businesses/me/subscription`)
      .flush({ detail: 'not found' }, { status: 404, statusText: 'Not Found' });
    expect(missing).toBeNull();
    expect(service.snapshot()).toBeNull();

    let failed = false;
    service.loadSnapshot().subscribe({ error: () => { failed = true; } });
    http.expectOne(`${environment.apiUrl}/businesses/me/subscription`)
      .flush({ detail: 'down' }, { status: 503, statusText: 'Unavailable' });
    expect(failed).toBe(true);
  });

  it('keeps plan ordering from backend metadata', () => {
    let plans: any[] = [];
    service.loadPlans().subscribe(result => { plans = result; });

    http.expectOne(`${environment.apiUrl}/businesses/me/plans`).flush({
      success: true,
      data: {
        plans: [
          { plan: 'free', sort_order: 20 },
          { plan: 'pro', sort_order: 10 },
        ],
      },
    });

    expect(plans.map(plan => plan.plan)).toEqual(['free', 'pro']);
    expect(service.plans().map(plan => plan.sort_order)).toEqual([20, 10]);
  });

  it('loads usage through Business Service and extracts entitlement denials only from known shapes', () => {
    let usage: any = null;
    service.loadUsage().subscribe(result => { usage = result; });

    http.expectOne(`${environment.apiUrl}/businesses/me/usage`).flush({
      success: true,
      data: { documents: { used: 2, limit: 10 } },
    });

    expect(usage.documents.used).toBe(2);

    const domainError = new HttpErrorResponse({
      status: 403,
      error: {
        detail: {
          code: 'BS-ENT-001',
          details: {
            code: 'ENTITLEMENT_LIMIT_REACHED',
            message: 'Limit reached',
            action: 'upgrade',
            current_plan: 'free',
            usage: { used: 1, limit: 1 },
          },
        },
      },
    });
    const directError = new HttpErrorResponse({
      status: 403,
      error: {
        detail: {
          code: 'ENTITLEMENT_LIMIT_REACHED',
          message: 'Document limit reached',
          action: 'upgrade',
          current_plan: 'free',
          usage: { used: 10, limit: 10 },
        },
      },
    });

    expect(service.extractEntitlementDenial(domainError)?.message).toBe('Limit reached');
    expect(service.extractEntitlementDenial(directError)?.message).toBe('Document limit reached');
    expect(service.extractEntitlementDenial(new Error('plain'))).toBeNull();
  });
});
