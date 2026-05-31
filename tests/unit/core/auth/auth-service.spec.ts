import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

import { environment } from '../../../../src/environments/environment';
import { AuthService } from '../../../../src/app/core/services/auth.service';
import {
  AUTH_EVENT_KEY,
  AUTH_STORAGE_KEY,
  CHAT_SESSION_STORAGE_KEY_PREFIX,
  LEGACY_CHAT_SESSION_STORAGE_KEY,
} from '../../../../src/app/core/constants/storage.constants';
import { fakeUser } from '../../support/fakes/fake-auth-service';

describe('AuthService identity storage boundary', () => {
  let service: AuthService;
  let http: HttpTestingController;
  const router = { navigate: vi.fn() };

  beforeEach(() => {
    router.navigate.mockClear();
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: Router, useValue: router },
      ],
    });
  });

  afterEach(() => {
    http?.verify();
  });

  it('clears malformed auth storage safely on startup', () => {
    localStorage.setItem(AUTH_STORAGE_KEY, '{not-json');

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);

    expect(service.currentUser()).toBeNull();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it('updates tokens and business id with one auth epoch event', () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
      user: fakeUser({ business_id: 'business_1' }),
      access_token: 'access_1',
      refresh_token: 'refresh_1',
    }));

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);

    let epochEvents = 0;
    service.authEpoch$.subscribe(() => { epochEvents += 1; });

    service.updateTokens('access_2', 'refresh_2', 'business_2');

    const stored = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || '{}');
    expect(epochEvents).toBe(1);
    expect(service.currentUser()?.business_id).toBe('business_2');
    expect(service.getToken()).toBe('access_2');
    expect(stored.access_token).toBe('access_2');
    expect(stored.refresh_token).toBe('refresh_2');
    expect(stored.user.business_id).toBe('business_2');
  });

  it('login saves normalized auth state and emits one auth epoch', () => {
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);

    let epochEvents = 0;
    let result: any = null;
    service.authEpoch$.subscribe(() => { epochEvents += 1; });
    service.login({ email: 'owner@example.com', password: 'secret' })
      .subscribe(response => { result = response; });

    const request = http.expectOne(`${environment.apiUrl}/auth/login`);
    expect(request.request.body).toEqual({ email: 'owner@example.com', password: 'secret' });
    request.flush({
      success: true,
      data: {
        user: { ...fakeUser({ id: '' }), user_id: 'user_from_backend' },
        access_token: 'access_login',
        refresh_token: 'refresh_login',
      },
      message: 'ok',
    });

    const stored = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || '{}');
    expect(epochEvents).toBe(1);
    expect(result.user.id).toBe('user_from_backend');
    expect(service.getToken()).toBe('access_login');
    expect(stored.user.id).toBe('user_from_backend');
  });

  it('register normalizes Indian phone numbers before sending credentials', () => {
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);

    service.register({
      name: 'Owner',
      email: 'owner@example.com',
      phone: '9876543210',
      password: 'secret',
    }).subscribe();

    const request = http.expectOne(`${environment.apiUrl}/auth/register`);
    expect(request.request.body.phone).toBe('+919876543210');
    request.flush({
      success: true,
      data: {
        user: fakeUser(),
        access_token: 'access_register',
        refresh_token: 'refresh_register',
      },
    });
  });

  it('refresh updates only the access token and logs out on refresh failure', () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
      user: fakeUser(),
      access_token: 'access_1',
      refresh_token: 'refresh_1',
    }));

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);

    service.refreshToken().subscribe();
    const refreshRequest = http.expectOne(`${environment.apiUrl}/auth/refresh`);
    expect(refreshRequest.request.body).toEqual({ refresh_token: 'refresh_1' });
    refreshRequest.flush({ success: true, data: { access_token: 'access_2' } });
    expect(service.getToken()).toBe('access_2');
    expect(JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || '{}').access_token).toBe('access_2');

    service.refreshToken().subscribe({ error: () => undefined });
    http.expectOne(`${environment.apiUrl}/auth/refresh`)
      .flush({ detail: 'expired' }, { status: 401, statusText: 'Unauthorized' });
    http.expectOne(`${environment.apiUrl}/auth/logout`).flush({ success: true });

    expect(service.currentUser()).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('profile and OTP updates are ignored when auth epoch changes mid-flight', () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
      user: fakeUser({ is_verified: false }),
      access_token: 'access_1',
      refresh_token: 'refresh_1',
    }));

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);

    service.verifyOtp('owner@example.com', '123456').subscribe();
    service.updateTokens('access_2', 'refresh_2');
    http.expectOne(`${environment.apiUrl}/auth/verify-otp`)
      .flush({ success: true, data: { user: fakeUser({ is_verified: true }) } });

    expect(service.currentUser()?.is_verified).toBe(false);
  });

  it('external logout events clear local auth state without self-looping', () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
      user: fakeUser(),
      access_token: 'access_1',
      refresh_token: 'refresh_1',
    }));

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);

    window.dispatchEvent(new StorageEvent('storage', {
      key: AUTH_EVENT_KEY,
      newValue: JSON.stringify({ source: 'other-tab', type: 'logout', epoch: 3 }),
    }));

    expect(service.currentUser()).toBeNull();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('reloads storage with one auth epoch event', () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
      user: fakeUser(),
      access_token: 'access_1',
      refresh_token: 'refresh_1',
    }));

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);

    let epochEvents = 0;
    service.authEpoch$.subscribe(() => { epochEvents += 1; });

    service.reloadFromStorage();

    expect(epochEvents).toBe(1);
  });

  it('logout clears auth state, scoped chat caches, selected tool storage, and broadcasts auth event', () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
      user: fakeUser(),
      access_token: 'access_1',
      refresh_token: 'refresh_1',
    }));
    localStorage.setItem(LEGACY_CHAT_SESSION_STORAGE_KEY, 'legacy');
    localStorage.setItem(`${CHAT_SESSION_STORAGE_KEY_PREFIX}:user_1:business_1`, 'scoped');
    localStorage.setItem(`${CHAT_SESSION_STORAGE_KEY_PREFIX}:user_2:business_2`, 'other');
    sessionStorage.setItem('om_selected_tool', 'document_search');

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);

    service.logout();
    http.expectOne(`${environment.apiUrl}/auth/logout`).flush({ success: true });

    expect(service.currentUser()).toBeNull();
    expect(service.getToken()).toBeNull();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(LEGACY_CHAT_SESSION_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(`${CHAT_SESSION_STORAGE_KEY_PREFIX}:user_1:business_1`)).toBeNull();
    expect(localStorage.getItem(`${CHAT_SESSION_STORAGE_KEY_PREFIX}:user_2:business_2`)).toBeNull();
    expect(localStorage.getItem(AUTH_EVENT_KEY)).toContain('logout');
    expect(sessionStorage.getItem('om_selected_tool')).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});
