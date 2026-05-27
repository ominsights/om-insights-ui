/**
 * My Business Plan & Usage page. It renders backend plan metadata, usage meters,
 * Razorpay checkout, downgrade requests, enterprise inquiries, and billing history.
 */
import { AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { filter, forkJoin, map, switchMap, take, timeout, timer } from 'rxjs';
import { PlanCode, PlanConfig, PendingPlanChange } from '@core/models/subscription.model';
import { EnterpriseInquiryRequest, InvoiceRecord, PaymentRecord } from '@core/models/payment.model';
import { AuthService } from '@core/services/auth.service';
import { PaymentService } from '@core/services/payment.service';
import { RazorpayCheckoutService } from '@core/services/razorpay-checkout.service';
import { SubscriptionService } from '@core/services/subscription.service';
import { ToastService } from '@core/services/toast.service';
import { BusinessUsageMetersComponent } from '@shared/components/data-display/usage-meters/usage-meters.component';

@Component({
  selector: 'app-workspace-subscription',
  standalone: true,
  imports: [RouterLink, DatePipe, BusinessUsageMetersComponent],
  templateUrl: './workspace-subscription.component.html',
  styleUrls: ['./workspace-subscription.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceSubscriptionComponent implements OnInit, AfterViewInit {
  private static readonly ACTIVATION_POLL_TIMEOUT_MS = 90_000;

  private readonly subscriptionService = inject(SubscriptionService);
  private readonly paymentService = inject(PaymentService);
  private readonly razorpayCheckout = inject(RazorpayCheckoutService);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly snapshot = this.subscriptionService.snapshot;
  readonly plans = this.subscriptionService.plans;
  readonly isLoading = this.subscriptionService.isLoading;
  readonly checkoutPlan = signal<PlanCode | null>(null);
  readonly activationPlan = signal<PlanCode | null>(null);
  readonly downgradePlan = signal<PlanCode | null>(null);
  readonly enterpriseContactVisible = signal(false);
  readonly enterpriseInquirySubmitting = signal(false);
  readonly enterpriseInquirySubmitted = signal(false);
  readonly enterpriseInquiryError = signal<string | null>(null);
  readonly payments = signal<PaymentRecord[]>([]);
  readonly invoices = signal<InvoiceRecord[]>([]);
  readonly billingHistoryLoading = signal(false);
  readonly billingHistoryError = signal<string | null>(null);
  readonly enterpriseInquiry = signal<EnterpriseInquiryRequest>({
    contact_name: '',
    work_email: '',
    phone: '',
    firm_name: '',
    expected_seats: null,
    message: '',
  });

  readonly currentPlan = computed(() => {
    const current = this.snapshot()?.plan;
    return this.plans().find(plan => plan.plan_code === current) ?? null;
  });
  readonly usageLabels = computed(() => this.currentPlan()?.usage_labels ?? {});
  readonly usageUpgradeLabels = computed(() => this.currentPlan()?.usage_upgrade_labels ?? {});
  readonly pendingPlanChange = computed(() => this.snapshot()?.pending_plan_change ?? null);
  readonly paymentRows = computed(() => {
    const invoicesByPayment = new Map(this.invoices().map(invoice => [invoice.payment_id, invoice]));
    return this.payments().map(payment => ({
      payment,
      invoice: invoicesByPayment.get(payment.payment_id) ?? null,
    }));
  });

  ngOnInit(): void {
    this.subscriptionService.loadPlans()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          this.toast.error({ title: 'Plans unavailable', message: 'Plan catalog could not be loaded.' });
        },
      });

    this.subscriptionService.loadSnapshot()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          this.toast.error({ title: 'Usage unavailable', message: 'Current usage details could not be loaded.' });
        },
      });

    this.loadBillingHistory();
  }

  ngAfterViewInit(): void {
    if (this.route.snapshot.fragment === 'plans') {
      this.scrollToPlans();
    }

    this.route.fragment
      .pipe(
        filter(fragment => fragment === 'plans'),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.scrollToPlans());
  }

  price(plan: PlanConfig): string {
    if (plan.price_monthly_inr === null || plan.price_monthly_inr === undefined) {
      return 'Custom';
    }
    if (plan.price_monthly_inr === 0) {
      return 'Free';
    }
    return `₹${plan.price_monthly_inr.toLocaleString('en-IN')}/month`;
  }

  annual(plan: PlanConfig): string {
    if (plan.price_annual_inr === 0) {
      return 'No annual billing';
    }
    if (plan.plan_code === 'enterprise') {
      return 'Assisted annual contract';
    }
    if (plan.price_annual_inr === null || plan.price_annual_inr === undefined) {
      return 'Annual details by discussion';
    }
    return `₹${plan.price_annual_inr.toLocaleString('en-IN')}/year`;
  }

  planPromise(plan: PlanConfig): string {
    return plan.plan_promise || 'Match plan capacity to your workflow';
  }

  planAction(plan: PlanConfig): string {
    const snapshot = this.snapshot();
    if (!snapshot) return 'Loading access...';
    if (this.checkoutPlan() === plan.plan_code) return 'Opening checkout...';
    if (this.activationPlan() === plan.plan_code) return 'Activating...';
    if (this.downgradePlan() === plan.plan_code) return 'Recording request...';
    if (plan.plan_code === snapshot.plan) return 'Current plan';
    if (plan.plan_code === 'enterprise') return 'Email us';
    if (this.isDowngrade(plan) && plan.plan_code === 'free') return 'Cancel paid renewal';
    if (this.isDowngrade(plan)) return 'Request downgrade';
    if (plan.plan_code === 'free') return 'No checkout needed';
    if (!this.isUpgrade(plan)) return 'Unavailable';
    return `Buy annual ${plan.display_name}`;
  }

  canCheckout(plan: PlanConfig): boolean {
    if (!this.snapshot()) return false;
    return this.isUpgrade(plan) &&
      this.isSelfServeCheckoutEnabled(plan) &&
      !this.checkoutPlan() &&
      !this.activationPlan() &&
      !this.downgradePlan();
  }

  isPlanInProgress(plan: PlanConfig): boolean {
    return this.checkoutPlan() === plan.plan_code ||
      this.activationPlan() === plan.plan_code ||
      this.downgradePlan() === plan.plan_code;
  }

  planNote(plan: PlanConfig): string {
    const snapshot = this.snapshot();
    if (!snapshot) {
      return 'We are loading your current access before enabling checkout.';
    }
    if (this.checkoutPlan() === plan.plan_code) {
      return 'Secure checkout is opening. Your current plan stays active until Business Service confirms payment.';
    }
    if (this.activationPlan() === plan.plan_code) {
      return 'Payment received. We are confirming activation from the backend before changing access.';
    }
    if (this.downgradePlan() === plan.plan_code) {
      return 'Recording the renewal change in Business Service. Your current access is not changing right now.';
    }
    if (plan.plan_code === 'enterprise') {
      return 'Send a billing request from this page. OmInsights stores it and follows up by email.';
    }
    if (this.isUpgrade(plan)) {
      return 'Secure annual checkout. First charge failures leave your current plan unchanged.';
    }
    if (this.isDowngrade(plan)) {
      if (plan.plan_code === 'free') {
        return 'Cancel paid renewal for the next cycle. Current paid access stays available until then and your data remains readable.';
      }
      return 'Request this plan for your next renewal. Current paid access stays available until then and your data remains readable.';
    }
    if (plan.plan_code === 'free') {
      return 'Free access is the automatic fallback if paid access expires. Your data stays readable.';
    }
    return 'This plan is not available for self-serve checkout from your current access.';
  }

  scrollToPlans(): void {
    requestAnimationFrame(() => {
      document.getElementById('plans')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  isUpgrade(plan: PlanConfig): boolean {
    const currentOrder = this.currentPlan()?.sort_order;
    return currentOrder !== undefined && plan.sort_order > currentOrder;
  }

  isDowngrade(plan: PlanConfig): boolean {
    const currentOrder = this.currentPlan()?.sort_order;
    return currentOrder !== undefined && plan.sort_order < currentOrder;
  }

  private isSelfServeCheckoutEnabled(plan: PlanConfig): boolean {
    return plan.self_serve_checkout_enabled === true;
  }

  startCheckout(plan: PlanConfig): void {
    if (!this.canCheckout(plan)) {
      if (plan.plan_code === 'enterprise') {
        this.showEnterpriseContact();
      } else if (this.isDowngrade(plan)) {
        this.requestDowngrade(plan);
      }
      return;
    }

    this.checkoutPlan.set(plan.plan_code);
    this.paymentService.createCheckout({ plan_code: plan.plan_code, billing_cycle: 'annual' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: checkout => {
          void this.openCheckout(plan, checkout.checkout_options);
        },
        error: error => {
          this.checkoutPlan.set(null);
          this.toast.error({ title: 'Checkout unavailable', message: this.checkoutErrorMessage(error) });
        },
      });
  }

  limit(plan: PlanConfig, key: string): string {
    const value = plan.limits[key];
    if (value === true) return 'Yes';
    if (value === false) return 'No';
    if (value === -1) return 'Custom';
    if (key === 'storage_bytes' && typeof value === 'number') {
      return this.storage(value);
    }
    return `${value ?? 0}`;
  }

  limitLabel(plan: PlanConfig, key: string): string {
    return plan.limit_labels?.[key] ?? key.replaceAll('_', ' ');
  }

  planLimitKeys(plan: PlanConfig): string[] {
    return plan.limit_display_keys?.length ? plan.limit_display_keys : Object.keys(plan.limits);
  }

  rateLimit(plan: PlanConfig): string {
    const query = plan.rate_limits?.['query_per_minute'];
    if (!query) return 'Standard pace';
    return `${query}/min query burst`;
  }

  storage(bytes: number): string {
    const gb = bytes / (1024 * 1024 * 1024);
    if (gb >= 1) {
      return `${gb.toFixed(gb >= 10 ? 0 : 1)} GB`;
    }
    return `${Math.round(bytes / (1024 * 1024))} MB`;
  }

  loadBillingHistory(): void {
    this.billingHistoryLoading.set(true);
    this.billingHistoryError.set(null);
    forkJoin({
      payments: this.paymentService.listPayments(10),
      invoices: this.paymentService.listInvoices(10),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ payments, invoices }) => {
          this.payments.set(payments);
          this.invoices.set(invoices);
          this.billingHistoryLoading.set(false);
        },
        error: () => {
          this.billingHistoryLoading.set(false);
          this.billingHistoryError.set('Billing history could not be loaded. Your current plan is unchanged.');
        },
      });
  }

  paymentAmount(payment: PaymentRecord): string {
    return `${payment.currency || 'INR'} ${payment.amount_inr.toLocaleString('en-IN')}`;
  }

  paymentReference(payment: PaymentRecord): string {
    return payment.provider_payment_id || payment.provider_order_id || payment.payment_id;
  }

  grantText(): string | null {
    const grant = this.snapshot()?.active_grant;
    if (!grant) return null;
    const expiry = new Date(grant.expires_at);
    return `${grant.plan_code} ${grant.grant_type} access until ${expiry.toLocaleDateString('en-IN')}`;
  }

  private async openCheckout(plan: PlanConfig, checkoutOptions: Parameters<RazorpayCheckoutService['open']>[0]): Promise<void> {
    const result = await this.razorpayCheckout.open(this.checkoutOptionsWithPrefill(checkoutOptions));
    this.checkoutPlan.set(null);
    if (result.status === 'unavailable') {
      this.toast.error({ title: 'Checkout could not open', message: 'Razorpay checkout script could not be loaded.' });
      return;
    }
    if (result.status === 'closed') {
      this.toast.info({
        title: 'Plan unchanged',
        message: 'Checkout was not completed. You can reopen it anytime.',
      });
      return;
    }

    this.activationPlan.set(plan.plan_code);
    this.toast.info({ title: 'Payment received', message: 'We are confirming activation from the payment provider.' });
    this.paymentService.confirmCheckout(result.response)
      .pipe(
        switchMap(() => this.subscriptionService.loadSnapshot()),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: snapshot => {
          if (snapshot?.plan === plan.plan_code && snapshot.status === 'active') {
            this.activationPlan.set(null);
            this.loadBillingHistory();
            this.toast.success({ title: 'Plan activated', message: 'Your paid workspace access is ready.' });
            return;
          }
          this.pollForActivation(plan.plan_code);
        },
        error: () => {
          this.activationPlan.set(null);
          this.toast.warning({
            title: 'Payment needs review',
            message: 'Your previous plan is preserved while Business Service verifies provider confirmation.',
          });
        },
      });
  }

  private checkoutOptionsWithPrefill(
    checkoutOptions: Parameters<RazorpayCheckoutService['open']>[0]
  ): Parameters<RazorpayCheckoutService['open']>[0] {
    const user = this.authService.currentUser();
    const prefill: Record<string, unknown> = {
      ...(checkoutOptions.prefill ?? {}),
    };
    if (user?.name && !prefill['name']) {
      prefill['name'] = user.name;
    }
    if (user?.email && !prefill['email']) {
      prefill['email'] = user.email;
    }
    if (user?.phone && !prefill['contact']) {
      prefill['contact'] = user.phone;
    }
    return {
      ...checkoutOptions,
      prefill,
    };
  }

  private requestDowngrade(plan: PlanConfig): void {
    if (this.downgradePlan()) {
      return;
    }
    this.downgradePlan.set(plan.plan_code);
    this.paymentService.requestDowngrade({ target_plan_code: plan.plan_code })
      .pipe(
        switchMap(request => this.subscriptionService.loadSnapshot().pipe(map(() => request))),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: request => {
          this.downgradePlan.set(null);
          const when = request.effective_at
            ? ` on ${new Date(request.effective_at).toLocaleDateString('en-IN')}`
            : ' at your next renewal';
          const action = plan.plan_code === 'free' ? 'Paid renewal cancellation' : 'Downgrade request';
          this.toast.success({
            title: `${action} recorded`,
            message: `${plan.display_name} is queued${when}. Your current access stays active until then.`,
          });
        },
        error: () => {
          this.downgradePlan.set(null);
          this.toast.error({
            title: 'Could not record downgrade',
            message: 'Please try again. Your current plan and data are unchanged.',
          });
        },
      });
  }

  openEnterpriseInquiry(): void {
    this.enterpriseContactVisible.set(true);
    this.enterpriseInquiryError.set(null);
  }

  updateEnterpriseInquiry(field: keyof EnterpriseInquiryRequest, event: Event): void {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    const rawValue = target.value;
    this.enterpriseInquiry.update(current => ({
      ...current,
      [field]: field === 'expected_seats'
        ? (rawValue ? Number(rawValue) : null)
        : rawValue,
    }));
  }

  submitEnterpriseInquiry(event: Event): void {
    event.preventDefault();
    const inquiry = this.normalizedEnterpriseInquiry();
    if (!inquiry) {
      this.enterpriseInquiryError.set('Add your name and a valid work email so billing can respond.');
      return;
    }
    this.enterpriseInquirySubmitting.set(true);
    this.enterpriseInquiryError.set(null);
    this.paymentService.createEnterpriseInquiry(inquiry)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.enterpriseInquirySubmitting.set(false);
          this.enterpriseInquirySubmitted.set(true);
          this.toast.success({
            title: 'Enterprise request sent',
            message: `Billing will follow up at ${inquiry.work_email}.`,
          });
        },
        error: error => {
          this.enterpriseInquirySubmitting.set(false);
          this.enterpriseInquiryError.set(this.checkoutErrorMessage(error));
          this.toast.error({
            title: 'Could not send request',
            message: 'Please check the form and try again.',
          });
        },
      });
  }

  pendingPlanChangeText(change: PendingPlanChange): string {
    const target = this.plans().find(plan => plan.plan_code === change.target_plan_code)?.display_name
      ?? change.target_plan_code;
    const when = change.effective_at
      ? new Date(change.effective_at).toLocaleDateString('en-IN')
      : 'your next renewal';
    return `${target} is scheduled for ${when}. Current paid access stays active until then.`;
  }

  private showEnterpriseContact(): void {
    this.openEnterpriseInquiry();
  }

  private normalizedEnterpriseInquiry(): EnterpriseInquiryRequest | null {
    const current = this.enterpriseInquiry();
    const contactName = current.contact_name.trim();
    const workEmail = current.work_email.trim().toLowerCase();
    if (contactName.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(workEmail)) {
      return null;
    }
    return {
      contact_name: contactName,
      work_email: workEmail,
      phone: current.phone?.trim() || null,
      firm_name: current.firm_name?.trim() || null,
      expected_seats: current.expected_seats || null,
      message: current.message?.trim() || null,
    };
  }

  private checkoutErrorMessage(error: unknown): string {
    const maybe = error as { error?: { detail?: { message?: string } | string; message?: string } };
    const detail = maybe?.error?.detail;
    if (typeof detail === 'object' && detail?.message) {
      return detail.message;
    }
    if (typeof detail === 'string') {
      return detail;
    }
    if (maybe?.error?.message) {
      return maybe.error.message;
    }
    return 'Could not create a secure Razorpay checkout session.';
  }

  private pollForActivation(planCode: PlanCode): void {
    timer(0, 2000)
      .pipe(
        switchMap(() => this.subscriptionService.loadSnapshot()),
        filter(snapshot => snapshot?.plan === planCode && snapshot.status === 'active'),
        take(1),
        timeout({ first: WorkspaceSubscriptionComponent.ACTIVATION_POLL_TIMEOUT_MS }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.activationPlan.set(null);
          this.loadBillingHistory();
          this.toast.success({ title: 'Plan activated', message: 'Your paid workspace access is ready.' });
        },
        error: () => {
          this.activationPlan.set(null);
          this.toast.warning({
            title: 'Activation is still pending',
            message: 'Your previous plan is preserved while the backend waits for provider confirmation.',
          });
        },
      });
  }
}
