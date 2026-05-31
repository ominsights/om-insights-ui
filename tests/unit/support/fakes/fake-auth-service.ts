import { signal } from '@angular/core';

import { User, UserRole } from '../../../../src/app/core/models/user.model';

export class FakeAuthService {
  private readonly _currentUser = signal<User | null>(fakeUser());
  readonly currentUser = this._currentUser.asReadonly();

  setUser(user: User | null): void {
    this._currentUser.set(user);
  }

  isAuthenticated(): boolean {
    return !!this._currentUser();
  }
}

export function fakeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user_1',
    email: 'owner@example.com',
    name: 'Owner',
    role: UserRole.BUSINESS_OWNER,
    business_id: 'business_1',
    is_verified: true,
    created_at: '2026-05-30T10:00:00Z',
    ...overrides,
  };
}
