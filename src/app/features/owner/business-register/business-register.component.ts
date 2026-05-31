/**
 * Business Registration Component
 * 3-step wizard for registering a legal practice
 */

import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal, computed } from '@angular/core';

import { Router, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import { BusinessService } from '@core/services/business.service';
import { DomainCatalogService } from '@core/services/domain-catalog.service';
import { ToastService } from '@core/services/toast.service';

@Component({
  selector: 'app-business-register',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule],
  templateUrl: './business-register.component.html',
  styleUrls: ['./business-register.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BusinessRegisterComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly businessService = inject(BusinessService);
  private readonly domainCatalog = inject(DomainCatalogService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  currentStep = signal(1);
  isSubmitting = signal(false);
  errorMessage = signal('');
  selectedDomain = signal<string | null>(null);

  domains = this.domainCatalog.domains;
  isCatalogLoading = this.domainCatalog.isLoading;
  catalogError = this.domainCatalog.error;

  steps = [
    { number: 1, label: 'Practice Info' },
    { number: 2, label: 'Contact' },
    { number: 3, label: 'Review' }
  ];

  businessForm: FormGroup = this.fb.group({
    business_name: ['', [Validators.required, Validators.minLength(2)]],
    domain: ['', [Validators.required]],
    subdomain: ['', [Validators.required]],
    city: ['', [Validators.required]],
    area: ['', [Validators.required]],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', [Validators.required, Validators.email]],
    owner_name: ['', [Validators.required]],
    website: ['']
  });

  availableSubdomains = computed(() => {
    const domainId = this.selectedDomain();
    if (!domainId) return [];
    return this.domainCatalog.getDomain(domainId)?.subdomains || [];
  });

  constructor() {
    const user = this.authService.currentUser();
    if (user?.name) this.businessForm.patchValue({ owner_name: user.name });
    if (user?.email) this.businessForm.patchValue({ email: user.email });
    if (user?.phone) {
      const phone = user.phone.replace(/^\+91/, '');
      this.businessForm.patchValue({ phone });
    }
  }

  ngOnInit(): void {
    this.loadDomainCatalog();
  }

  loadDomainCatalog(): void {
    this.domainCatalog.load({ forceRefresh: !!this.catalogError() }).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      error: () => {}
    });
  }

  selectDomain(domainId: string): void {
    this.selectedDomain.set(domainId);
    this.businessForm.patchValue({ domain: domainId, subdomain: '' });
  }

  selectSubdomain(subdomainId: string): void {
    this.businessForm.patchValue({ subdomain: subdomainId });
  }

  isFieldInvalid(field: string): boolean {
    const control = this.businessForm.get(field);
    return !!(control && control.invalid && control.touched);
  }

  getBusinessInitials(): string {
    const name = this.businessForm.get('business_name')?.value || '';
    return name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) || 'BZ';
  }

  getFullCategoryLabel(): string {
    const domain = this.businessForm.get('domain')?.value;
    const subdomain = this.businessForm.get('subdomain')?.value;
    if (!domain || !subdomain) return '';
    return `${this.getDomainName(domain)} → ${this.getSubdomainName(domain, subdomain)}`;
  }

  getDomainName(domainId: string): string {
    return this.domainCatalog.domainName(domainId);
  }

  getSubdomainName(domainId: string, subdomainId: string): string {
    return this.domainCatalog.subdomainName(domainId, subdomainId);
  }

  getValidationErrors(): Array<{ field: string; message: string; step: number }> {
    const errors: Array<{ field: string; message: string; step: number }> = [];

    const fieldConfig: Record<string, { message: string; step: number }> = {
      business_name: { message: 'Practice name is required', step: 1 },
      domain: { message: 'Please select a domain', step: 1 },
      subdomain: { message: 'Please select a specialization', step: 1 },
      city: { message: 'City is required', step: 1 },
      area: { message: 'Area is required', step: 1 },
      phone: { message: 'Valid phone number is required', step: 2 },
      email: { message: 'Valid email is required', step: 2 },
      owner_name: { message: 'Your name is required', step: 2 },
    };

    Object.keys(this.businessForm.controls).forEach(field => {
      const control = this.businessForm.get(field);
      if (control?.invalid) {
        const config = fieldConfig[field];
        if (config) errors.push({ field, ...config });
      }
    });

    return errors;
  }

  goToStep(step: number): void {
    if (step >= 1 && step <= 3) this.currentStep.set(step);
  }

  nextStep(): void {
    const stepFields: Record<number, string[]> = {
      1: ['business_name', 'domain', 'subdomain', 'city', 'area'],
      2: ['phone', 'email', 'owner_name']
    };

    const fieldsToValidate = stepFields[this.currentStep()] || [];
    let isValid = true;

    fieldsToValidate.forEach(field => {
      const control = this.businessForm.get(field);
      if (control) {
        control.markAsTouched();
        if (control.invalid) isValid = false;
      }
    });

    if (isValid && this.currentStep() < 3) {
      this.currentStep.update(s => s + 1);
    }
  }

  previousStep(): void {
    if (this.currentStep() > 1) this.currentStep.update(s => s - 1);
  }

  onSubmit(): void {
    if (this.isSubmitting()) return;

    if (this.businessForm.invalid) {
      this.businessForm.markAllAsTouched();
      this.toast.error({ title: 'Please fix errors', message: 'Check the form for missing fields' });
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');

    const f = this.businessForm.value;

    const data = {
      business_name: f.business_name,
      domain: f.domain,
      subdomain: f.subdomain,
      city: f.city,
      area: f.area,
      phone: f.phone,
      email: f.email,
      owner_name: f.owner_name,
      website_url: f.website || undefined
    };

    this.businessService.registerBusiness(data).subscribe({
      next: (result) => {
        if (result.newTokens) {
          this.authService.updateTokens(
            result.newTokens.access_token,
            result.newTokens.refresh_token,
            result.business.business_id
          );
        } else if (result.business?.business_id) {
          this.authService.updateUserBusiness(result.business.business_id);
        }

        this.isSubmitting.set(false);
        this.toast.success({
          title: 'Welcome aboard! 🎉',
          message: 'Your legal practice workspace is set up.'
        });
        this.router.navigate(['/my/dashboard']);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        const msg = err instanceof Error ? err.message : 'Registration failed. Please try again.';
        this.errorMessage.set(msg);
        this.toast.error({ title: 'Registration Failed', message: msg });
      }
    });
  }
}
