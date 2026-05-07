import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, takeUntil } from 'rxjs';
import { environment } from '@env';
import { ApiEnvelope } from '@core/models/subscription.model';
import {
  BillingProfile,
  CheckoutConfirmation,
  CheckoutIntent,
  ConfirmCheckoutRequest,
  CreateCheckoutRequest,
  CreateDowngradeRequest,
  EnterpriseInquiryRecord,
  EnterpriseInquiryRequest,
  InvoiceRecord,
  PaymentRecord,
  PlanChangeRequest,
} from '@core/models/payment.model';
import { IdentityScopeService } from './identity-scope.service';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly http = inject(HttpClient);
  private readonly identityScope = inject(IdentityScopeService);
  private readonly apiUrl = environment.apiUrl;

  createCheckout(request: CreateCheckoutRequest): Observable<CheckoutIntent> {
    const scope = this.identityScope.capture();
    return this.http
      .post<ApiEnvelope<{ checkout: CheckoutIntent }>>(`${this.apiUrl}/businesses/me/subscription/checkout`, request)
      .pipe(
        takeUntil(this.identityScope.cancelWhenChanged(scope)),
        map(response => response.data.checkout)
      );
  }

  confirmCheckout(request: ConfirmCheckoutRequest): Observable<CheckoutConfirmation> {
    const scope = this.identityScope.capture();
    return this.http
      .post<ApiEnvelope<CheckoutConfirmation>>(
        `${this.apiUrl}/businesses/me/subscription/checkout/confirm`,
        request
      )
      .pipe(
        takeUntil(this.identityScope.cancelWhenChanged(scope)),
        map(response => response.data)
      );
  }

  requestDowngrade(request: CreateDowngradeRequest): Observable<PlanChangeRequest> {
    const scope = this.identityScope.capture();
    return this.http
      .post<ApiEnvelope<{ plan_change_request: PlanChangeRequest }>>(
        `${this.apiUrl}/businesses/me/subscription/downgrade-request`,
        request
      )
      .pipe(
        takeUntil(this.identityScope.cancelWhenChanged(scope)),
        map(response => response.data.plan_change_request)
      );
  }

  createEnterpriseInquiry(request: EnterpriseInquiryRequest): Observable<EnterpriseInquiryRecord> {
    const scope = this.identityScope.capture();
    return this.http
      .post<ApiEnvelope<{ enterprise_inquiry: EnterpriseInquiryRecord }>>(
        `${this.apiUrl}/businesses/me/subscription/enterprise-inquiry`,
        request
      )
      .pipe(
        takeUntil(this.identityScope.cancelWhenChanged(scope)),
        map(response => response.data.enterprise_inquiry)
      );
  }

  getBillingProfile(): Observable<BillingProfile | null> {
    const scope = this.identityScope.capture();
    return this.http
      .get<ApiEnvelope<{ billing_profile: BillingProfile | null }>>(`${this.apiUrl}/businesses/me/billing-profile`)
      .pipe(
        takeUntil(this.identityScope.cancelWhenChanged(scope)),
        map(response => response.data.billing_profile)
      );
  }

  listPayments(limit = 50): Observable<PaymentRecord[]> {
    const scope = this.identityScope.capture();
    return this.http
      .get<ApiEnvelope<{ payments: PaymentRecord[] }>>(`${this.apiUrl}/businesses/me/payments?limit=${limit}`)
      .pipe(
        takeUntil(this.identityScope.cancelWhenChanged(scope)),
        map(response => response.data.payments)
      );
  }

  listInvoices(limit = 50): Observable<InvoiceRecord[]> {
    const scope = this.identityScope.capture();
    return this.http
      .get<ApiEnvelope<{ invoices: InvoiceRecord[] }>>(`${this.apiUrl}/businesses/me/invoices?limit=${limit}`)
      .pipe(
        takeUntil(this.identityScope.cancelWhenChanged(scope)),
        map(response => response.data.invoices)
      );
  }
}
