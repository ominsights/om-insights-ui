import { HttpErrorResponse, HttpRequest, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../../../src/app/core/services/auth.service';
import { authInterceptor, resetAuthInterceptorForTests } from '../../../../src/app/core/interceptors/auth.interceptor';

describe('authInterceptor refresh boundary', () => {
  afterEach(() => {
    resetAuthInterceptorForTests();
  });

  it('does not add auth headers to auth endpoints', () => {
    const auth = fakeInterceptorAuth();
    let captured: HttpRequest<unknown> | undefined;
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: auth }],
    });

    TestBed.runInInjectionContext(() => {
      authInterceptor(new HttpRequest('POST', '/auth/login', null), req => {
        captured = req;
        return of(new HttpResponse({ status: 200 }));
      }).subscribe();
    });

    const request = captured as unknown as HttpRequest<unknown>;
    expect(request.headers.has('Authorization')).toBe(false);
  });

  it('adds auth headers to normal requests', () => {
    const auth = fakeInterceptorAuth();
    let captured: HttpRequest<unknown> | undefined;
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: auth }],
    });

    TestBed.runInInjectionContext(() => {
      authInterceptor(new HttpRequest('GET', '/businesses/me'), req => {
        captured = req;
        return of(new HttpResponse({ status: 200 }));
      }).subscribe();
    });

    const request = captured as unknown as HttpRequest<unknown>;
    expect(request.headers.get('Authorization')).toBe('Bearer access_1');
  });

  it('refreshes once and retries a 401 request with the new token', () => {
    const auth = fakeInterceptorAuth();
    const seenHeaders: Array<string | null> = [];
    let token = 'access_1';
    auth.getToken.mockImplementation(() => token);
    auth.refreshToken.mockImplementation(() => {
      token = 'access_2';
      return of(void 0);
    });
    let calls = 0;

    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: auth }],
    });

    TestBed.runInInjectionContext(() => {
      authInterceptor(new HttpRequest('GET', '/businesses/me'), req => {
        seenHeaders.push(req.headers.get('Authorization'));
        calls += 1;
        if (calls === 1) {
          return throwError(() => new HttpErrorResponse({ status: 401, url: req.url }));
        }
        return of(new HttpResponse({ status: 200 }));
      }).subscribe();
    });

    expect(auth.refreshToken).toHaveBeenCalledTimes(1);
    expect(seenHeaders).toEqual(['Bearer access_1', 'Bearer access_2']);
  });
});

function fakeInterceptorAuth(): any {
  return {
    getToken: vi.fn(() => 'access_1'),
    getAuthEpoch: vi.fn(() => 0),
    refreshToken: vi.fn(() => of(void 0)),
    logout: vi.fn(),
    authEpoch$: NEVER,
  };
}
