import { signal } from '@angular/core';
import { Observable, Subject } from 'rxjs';

import { IdentityScopeSnapshot } from '../../../../src/app/core/services/identity-scope.service';

export class FakeIdentityScope {
  private readonly scopeChangedSubject = new Subject<IdentityScopeSnapshot>();
  private readonly _scopeKey = signal('user_1::business_1');
  private version = 0;

  readonly scopeKey = this._scopeKey.asReadonly();
  readonly scopeChanged$ = this.scopeChangedSubject.asObservable();

  capture(): IdentityScopeSnapshot {
    const [userId = 'user_1', businessId = 'business_1'] = this._scopeKey().split('::');
    return {
      key: this._scopeKey(),
      version: this.version,
      userId,
      businessId,
    };
  }

  isCurrent(scope: IdentityScopeSnapshot): boolean {
    const current = this.capture();
    return scope.key === current.key && scope.version === current.version;
  }

  cancelWhenChanged(scope: IdentityScopeSnapshot): Observable<IdentityScopeSnapshot> {
    return new Observable(subscriber => {
      const subscription = this.scopeChanged$.subscribe(next => {
        if (next.key !== scope.key || next.version !== scope.version) {
          subscriber.next(next);
        }
      });
      return () => subscription.unsubscribe();
    });
  }

  storageSuffix(): string {
    const scope = this.capture();
    return `${scope.userId}:${scope.businessId}`;
  }

  switchTo(scopeKey: string): void {
    this.version += 1;
    this._scopeKey.set(scopeKey);
    this.scopeChangedSubject.next(this.capture());
  }
}
