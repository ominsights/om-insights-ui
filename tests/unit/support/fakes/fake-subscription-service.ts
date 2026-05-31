import { Subject } from 'rxjs';

export class FakeSubscriptionService {
  readonly planChangedSubject = new Subject<unknown>();
  readonly planChanged$ = this.planChangedSubject.asObservable();

  emitPlanChange(): void {
    this.planChangedSubject.next(null);
  }
}
