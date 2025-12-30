/**
 * Business Registration Component
 * Multi-step form with Domain → Subdomain selection
 */

import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { BusinessService } from '../../../core/services/business.service';
import { ToastService } from '../../../core/services/toast.service';
import { BUSINESS_DOMAINS, getDomainById, getDomainName, getSubdomainName } from '../../../core/models/business.model';

@Component({
  selector: 'app-business-register',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule],
  template: `
    <div class="min-h-screen bg-gray-50 py-8">
      <div class="max-w-3xl mx-auto px-4">
        <!-- Header -->
        <div class="text-center mb-8 animate-slide-up">
          <a routerLink="/my/dashboard" class="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"/>
            </svg>
            Back to Dashboard
          </a>
          <h1 class="text-3xl font-bold text-gray-900 mb-2">Register Your Business</h1>
          <p class="text-gray-600">Let's get your AI assistant up and running</p>
        </div>
        
        <!-- Progress Steps -->
        <div class="flex items-center justify-center gap-4 mb-8">
          @for (step of steps; track step.number; let i = $index) {
            <div class="flex items-center">
              <div 
                class="w-10 h-10 rounded-full flex items-center justify-center font-bold transition-all"
                [class]="currentStep() >= step.number ? 'gradient-primary text-white' : 'bg-gray-200 text-gray-500'"
              >
                @if (currentStep() > step.number) {
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                  </svg>
                } @else {
                  {{ step.number }}
                }
              </div>
              @if (i < steps.length - 1) {
                <div 
                  class="w-12 sm:w-16 h-1 mx-2 rounded-full transition-all"
                  [class]="currentStep() > step.number ? 'gradient-primary' : 'bg-gray-200'"
                ></div>
              }
            </div>
          }
        </div>

        <!-- Form Card -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <form [formGroup]="businessForm" (ngSubmit)="onSubmit()">
            
            <!-- Step 1: Business Info with Domain/Subdomain -->
            @if (currentStep() === 1) {
              <div class="p-8">
                <h2 class="text-xl font-bold text-gray-900 mb-6">Tell us about your business</h2>
                
                <div class="space-y-6">
                  <!-- Business Name -->
                  <div>
                    <label class="label">Business Name *</label>
                    <input 
                      type="text" 
                      formControlName="business_name"
                      class="input"
                      [class.input-error]="isFieldInvalid('business_name')"
                      placeholder="e.g., Drunken Monkey Cafe"
                    >
                    @if (isFieldInvalid('business_name')) {
                      <p class="error-text">Business name is required (min 2 characters)</p>
                    }
                  </div>
                  
                  <!-- Domain Selection -->
                  <div>
                    <label class="label">Business Domain *</label>
                    <p class="text-sm text-gray-500 mb-3">Select the industry your business belongs to</p>
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      @for (domain of domains; track domain.id) {
                        <button
                          type="button"
                          (click)="selectDomain(domain.id)"
                          class="p-4 rounded-xl border-2 text-left transition-all hover:border-blue-300"
                          [class]="selectedDomain() === domain.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'"
                        >
                          <span class="text-2xl mb-2 block">{{ domain.icon }}</span>
                          <span class="font-medium text-gray-900 text-sm">{{ domain.name }}</span>
                        </button>
                      }
                    </div>
                    @if (isFieldInvalid('domain')) {
                      <p class="error-text mt-2">Please select a business domain</p>
                    }
                  </div>
                  
                  <!-- Subdomain Selection (shown after domain is selected) -->
                  @if (selectedDomain()) {
                    <div class="animate-slide-up">
                      <label class="label">Business Type *</label>
                      <p class="text-sm text-gray-500 mb-3">What type of {{ getDomainName(selectedDomain()!) }} business?</p>
                      <div class="grid grid-cols-2 gap-3">
                        @for (sub of availableSubdomains(); track sub.id) {
                          <button
                            type="button"
                            (click)="selectSubdomain(sub.id)"
                            class="p-3 rounded-xl border-2 text-left transition-all hover:border-blue-300"
                            [class]="businessForm.get('subdomain')?.value === sub.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'"
                          >
                            <span class="font-medium text-gray-900 text-sm">{{ sub.name }}</span>
                          </button>
                        }
                      </div>
                      @if (isFieldInvalid('subdomain')) {
                        <p class="error-text mt-2">Please select a business type</p>
                      }
                    </div>
                  }
                  
                  <!-- City & Area -->
                  <div class="grid grid-cols-2 gap-4">
                    <div>
                      <label class="label">City *</label>
                      <input 
                        type="text" 
                        formControlName="city"
                        class="input"
                        [class.input-error]="isFieldInvalid('city')"
                        placeholder="e.g., Hyderabad"
                      >
                    </div>
                    <div>
                      <label class="label">Area *</label>
                      <input 
                        type="text" 
                        formControlName="area"
                        class="input"
                        [class.input-error]="isFieldInvalid('area')"
                        placeholder="e.g., Banjara Hills"
                      >
                    </div>
                  </div>
                  
                  <!-- Full Address -->
                  <div>
                    <label class="label">Full Address (Optional)</label>
                    <textarea 
                      formControlName="address"
                      class="input min-h-[80px]"
                      placeholder="Street address, landmark, etc."
                    ></textarea>
                  </div>
                </div>
              </div>
            }

            <!-- Step 2: Contact Info -->
            @if (currentStep() === 2) {
              <div class="p-8">
                <h2 class="text-xl font-bold text-gray-900 mb-6">Contact Information</h2>
                
                <div class="space-y-6">
                  <!-- WhatsApp Number -->
                  <div>
                    <label class="label">WhatsApp Business Number *</label>
                    <div class="flex gap-2">
                      <div class="w-20 flex items-center justify-center bg-gray-100 border-2 border-gray-200 rounded-xl text-gray-600 font-medium text-sm">
                        +91
                      </div>
                      <input 
                        type="tel" 
                        formControlName="whatsapp"
                        class="input flex-1"
                        [class.input-error]="isFieldInvalid('whatsapp')"
                        placeholder="9876543210"
                        maxlength="10"
                      >
                    </div>
                    <p class="text-xs text-gray-500 mt-1">This is the number customers will message</p>
                    @if (isFieldInvalid('whatsapp')) {
                      <p class="error-text">Enter a valid 10-digit mobile number</p>
                    }
                  </div>
                  
                  <!-- Email -->
                  <div>
                    <label class="label">Business Email (Optional)</label>
                    <input 
                      type="email" 
                      formControlName="email"
                      class="input"
                      placeholder="hello@yourbusiness.com"
                    >
                  </div>
                  
                  <!-- Website -->
                  <div>
                    <label class="label">Website URL (Optional)</label>
                    <input 
                      type="url" 
                      formControlName="website"
                      class="input"
                      placeholder="https://yourbusiness.com"
                    >
                    <p class="text-xs text-gray-500 mt-1">We'll use this to auto-fill your business info</p>
                  </div>
                </div>
              </div>
            }
            
            <!-- Step 3: Review -->
            @if (currentStep() === 3) {
              <div class="p-8">
                <h2 class="text-xl font-bold text-gray-900 mb-6">Review Your Information</h2>
                
                <div class="space-y-6">
                  <!-- Business Card Preview -->
                  <div class="bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl p-6 border border-blue-100">
                    <div class="flex items-start gap-4">
                      <div class="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center text-white text-2xl font-bold flex-shrink-0">
                        {{ getBusinessInitials() }}
                      </div>
                      <div>
                        <h3 class="text-xl font-bold text-gray-900">{{ businessForm.get('business_name')?.value }}</h3>
                        <p class="text-gray-600">{{ getFullCategoryLabel() }}</p>
                        <p class="text-gray-500 text-sm mt-1">
                          {{ businessForm.get('area')?.value }}, {{ businessForm.get('city')?.value }}
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  <!-- Details Grid -->
                  <div class="grid md:grid-cols-2 gap-6">
                    <div class="space-y-3">
                      <h4 class="font-semibold text-gray-900">Business Details</h4>
                      <div class="text-sm space-y-2">
                        <p><span class="text-gray-500">Domain:</span> <span class="font-medium">{{ getDomainName(businessForm.get('domain')?.value) }}</span></p>
                        <p><span class="text-gray-500">Type:</span> <span class="font-medium">{{ getSubdomainName(businessForm.get('domain')?.value, businessForm.get('subdomain')?.value) }}</span></p>
                        <p><span class="text-gray-500">Location:</span> <span class="font-medium">{{ businessForm.get('area')?.value }}, {{ businessForm.get('city')?.value }}</span></p>
                      </div>
                    </div>
                    <div class="space-y-3">
                      <h4 class="font-semibold text-gray-900">Contact</h4>
                      <div class="text-sm space-y-2">
                        <p><span class="text-gray-500">WhatsApp:</span> <span class="font-medium text-green-600">+91 {{ businessForm.get('whatsapp')?.value }}</span></p>
                        @if (businessForm.get('email')?.value) {
                          <p><span class="text-gray-500">Email:</span> <span class="font-medium">{{ businessForm.get('email')?.value }}</span></p>
                        }
                        @if (businessForm.get('website')?.value) {
                          <p><span class="text-gray-500">Website:</span> <span class="font-medium">{{ businessForm.get('website')?.value }}</span></p>
                        }
                      </div>
                    </div>
                  </div>
                  
                  <!-- What's Next -->
                  <div class="bg-green-50 border border-green-100 rounded-xl p-4">
                    <h4 class="font-semibold text-green-800 mb-2">🎉 What happens next?</h4>
                    <ul class="text-sm text-green-700 space-y-1">
                      <li>• We'll verify your WhatsApp number</li>
                      <li>• AI tools will be configured based on your business type</li>
                      <li>• Your assistant will be ready to serve customers</li>
                    </ul>
                  </div>
                  
                  <!-- Error Message -->
                  @if (errorMessage()) {
                    <div class="bg-red-50 border border-red-100 rounded-xl p-4">
                      <p class="text-sm text-red-700">{{ errorMessage() }}</p>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- Footer Actions -->
            <div class="px-8 py-6 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
              @if (currentStep() > 1) {
                <button type="button" (click)="previousStep()" class="btn-secondary btn-md">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
                  </svg>
                  Previous
                </button>
              } @else {
                <div></div>
              }
              
              @if (currentStep() < 3) {
                <button type="button" (click)="nextStep()" class="btn-primary btn-md">
                  Continue
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
                  </svg>
                </button>
              } @else {
                <button type="submit" class="btn-primary btn-md" [disabled]="isSubmitting()">
                  @if (isSubmitting()) {
                    <svg class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                    </svg>
                    Registering...
                  } @else {
                    Register Business
                  }
                </button>
              }
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
})
export class BusinessRegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly businessService = inject(BusinessService);
  private readonly toast = inject(ToastService);
  
  currentStep = signal(1);
  isSubmitting = signal(false);
  errorMessage = signal('');
  selectedDomain = signal<string | null>(null);
  
  domains = BUSINESS_DOMAINS;
  steps = [
    { number: 1, label: 'Business Info' },
    { number: 2, label: 'Contact' },
    { number: 3, label: 'Review' }
  ];
  
  businessForm: FormGroup = this.fb.group({
    business_name: ['', [Validators.required, Validators.minLength(2)]],
    domain: ['', [Validators.required]],
    subdomain: ['', [Validators.required]],
    city: ['', [Validators.required]],
    area: ['', [Validators.required]],
    address: [''],
    whatsapp: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', [Validators.email]],
    website: ['']
  });
  
  availableSubdomains = computed(() => {
    const domainId = this.selectedDomain();
    if (!domainId) return [];
    return getDomainById(domainId)?.subdomains || [];
  });
  
  getDomainName = getDomainName;
  getSubdomainName = getSubdomainName;
  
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
    return `${getDomainName(domain)} → ${getSubdomainName(domain, subdomain)}`;
  }
  
  nextStep(): void {
    const step1Fields = ['business_name', 'domain', 'subdomain', 'city', 'area'];
    const step2Fields = ['whatsapp'];
    const fieldsToValidate = this.currentStep() === 1 ? step1Fields : step2Fields;
    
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
    if (this.businessForm.invalid) {
      this.businessForm.markAllAsTouched();
      return;
    }
    
    this.isSubmitting.set(true);
    this.errorMessage.set('');
    
    const f = this.businessForm.value;
    const user = this.authService.currentUser();
    
    const data = {
      business_name: f.business_name,
      domain: f.domain,
      subdomain: f.subdomain,
      category: f.subdomain, // Legacy field
      city: f.city,
      area: f.area,
      address: f.address || undefined,
      whatsapp_number: f.whatsapp,
      email: f.email || undefined,
      website: f.website || undefined,
      owner_name: user?.name || 'Business Owner'
    };
    
    console.log('Submitting business registration:', data);
    
    this.businessService.registerBusiness(data).subscribe({
      next: (business) => {
        console.log('Business registered successfully:', business);
        if (business?.business_id && business.business_id !== 'pending') {
          this.authService.updateUserBusiness(business.business_id);
        }
        this.isSubmitting.set(false);
        this.toast.success({ title: 'Business Registered!', message: 'Your AI assistant is being set up' });
        this.router.navigate(['/my/dashboard']);
      },
      error: (err) => {
        console.error('Registration error full:', err);
        this.isSubmitting.set(false);
        
        // Extract the most useful error message
        let msg = 'Registration failed. Please try again.';
        if (err instanceof Error) {
          msg = err.message;
        } else if (typeof err === 'string') {
          msg = err;
        } else if (err?.error?.detail) {
          // FastAPI validation errors
          if (Array.isArray(err.error.detail)) {
            msg = err.error.detail.map((e: any) => `${e.loc?.join('.')}: ${e.msg}`).join('\n');
          } else {
            msg = err.error.detail;
          }
        } else if (err?.error?.message) {
          msg = err.error.message;
        } else if (err?.message) {
          msg = err.message;
        }
        
        this.errorMessage.set(msg);
        this.toast.error({ title: 'Registration Failed', message: msg.split('\n')[0] });
      }
    });
  }
}
