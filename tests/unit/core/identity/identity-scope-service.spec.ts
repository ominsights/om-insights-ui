import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { AuthService } from '../../../../src/app/core/services/auth.service';
import { IdentityScopeService } from '../../../../src/app/core/services/identity-scope.service';
import { FakeAuthService, fakeUser } from '../../support/fakes/fake-auth-service';

describe('IdentityScopeService tenant cache boundary', () => {
  let auth: FakeAuthService;
  let service: IdentityScopeService;

  beforeEach(() => {
    auth = new FakeAuthService();
    TestBed.configureTestingModule({
      providers: [
        IdentityScopeService,
        { provide: AuthService, useValue: auth },
      ],
    });
    service = TestBed.inject(IdentityScopeService);
  });

  it('normalizes user and business into a stable storage suffix', () => {
    auth.setUser(fakeUser({
      id: ' User 1 ',
      email: 'owner@example.com',
      business_id: ' Business/One ',
    }));
    TestBed.tick();

    expect(service.capture()).toMatchObject({
      key: 'user_1::business_one',
      userId: 'user_1',
      businessId: 'business_one',
    });
    expect(service.storageSuffix()).toBe('user_1:business_one');
  });

  it('increments scope version and emits when identity changes', () => {
    const initial = service.capture();
    const changes: string[] = [];
    service.scopeChanged$.subscribe(scope => changes.push(`${scope.key}:${scope.version}`));

    auth.setUser(fakeUser({ id: 'user_2', business_id: 'business_2' }));
    TestBed.tick();

    const next = service.capture();
    expect(next.key).toBe('user_2::business_2');
    expect(next.version).toBe(initial.version + 1);
    expect(service.isCurrent(initial)).toBe(false);
    expect(service.isCurrent(next)).toBe(true);
    expect(changes).toEqual(['user_2::business_2:1']);
  });

  it('cancelWhenChanged emits only for a changed scope', () => {
    const initial = service.capture();
    const cancelled: string[] = [];
    service.cancelWhenChanged(initial).subscribe(scope => cancelled.push(scope.key));

    auth.setUser(fakeUser({ id: 'user_1', business_id: 'business_1' }));
    TestBed.tick();
    expect(cancelled).toEqual([]);

    auth.setUser(fakeUser({ id: 'user_1', business_id: 'business_2' }));
    TestBed.tick();
    expect(cancelled).toEqual(['user_1::business_2']);
  });

  it('uses anonymous no-business scope when auth is cleared', () => {
    auth.setUser(null);
    TestBed.tick();

    expect(service.capture()).toMatchObject({
      key: 'anonymous::no_business',
      userId: 'anonymous',
      businessId: 'no_business',
    });
  });
});
