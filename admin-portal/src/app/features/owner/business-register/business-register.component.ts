/**
 * Business Registration Component (Simplified)
 * 
 * Streamlined 3-step form: Business Info → Contact → Review
 * 
 * PIVOT: Removed website crawling/enrichment - users get immediate access
 * to Query Interface and Tool Catalog after registration.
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
          <p class="text-gray-600">Get started with AI-powered tools in minutes</p>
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
                  class="w-12 h-1 mx-2 rounded-full transition-all"
                  [class]="currentStep() > step.number ? 'gradient-primary' : 'bg-gray-200'"
                ></div>
              }
            </div>
          }
        </div>

        <!-- Form Card -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <form [formGroup]="businessForm" (ngSubmit)="onSubmit()">
            
            <!-- Step 1: Business Info -->
            @if (currentStep() === 1) {
              <div class="p-6 sm:p-8">
                <h2 class="text-xl font-bold text-gray-900 mb-6">Tell us about your business</h2>
                
                <div class="space-y-6">
                  <!-- Business Name -->
                  <div>
                    <label class="label">Business/Firm Name *</label>
                    <input 
                      type="text" 
                      formControlName="business_name"
                      class="input"
                      [class.input-error]="isFieldInvalid('business_name')"
                      placeholder="e.g., Kumar & Associates Law Firm"
                    >
                    @if (isFieldInvalid('business_name')) {
                      <p class="error-text">Business name is required (min 2 characters)</p>
                    }
                  </div>
                  
                  <!-- Domain Selection -->
                  <div>
                    <label class="label">Professional Domain *</label>
                    <p class="text-sm text-gray-500 mb-3">Select your area of practice</p>
                    <div class="grid grid-cols-2 gap-3">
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
                      <p class="error-text mt-2">Please select a domain</p>
                    }
                  </div>
                  
                  <!-- Subdomain Selection -->
                  @if (selectedDomain()) {
                    <div class="animate-slide-up">
                      <label class="label">Specialization *</label>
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
                        <p class="error-text mt-2">Please select a specialization</p>
                      }
                    </div>
                  }
                  
                  <!-- Location -->
                  <div class="grid grid-cols-2 gap-4">
                    <div>
                      <label class="label">City *</label>
                      <input type="text" formControlName="city" class="input" [class.input-error]="isFieldInvalid('city')" placeholder="e.g., Mumbai">
                    </div>
                    <div>
                      <label class="label">Area *</label>
                      <input type="text" formControlName="area" class="input" [class.input-error]="isFieldInvalid('area')" placeholder="e.g., Andheri West">
                    </div>
                  </div>
                </div>
              </div>
            }

            <!-- Step 2: Contact Info -->
            @if (currentStep() === 2) {
              <div class="p-6 sm:p-8">
                <h2 class="text-xl font-bold text-gray-900 mb-6">Contact Information</h2>
                
                <div class="space-y-6">
                  <!-- Phone Number -->
                  <div>
                    <label class="label">Phone Number *</label>
                    <div class="flex gap-2">
                      <div class="w-20 flex items-center justify-center bg-gray-100 border-2 border-gray-200 rounded-xl text-gray-600 font-medium text-sm">
                        +91
                      </div>
                      <input 
                        type="tel" 
                        formControlName="phone"
                        class="input flex-1"
                        [class.input-error]="isFieldInvalid('phone')"
                        placeholder="9876543210"
                        maxlength="10"
                      >
                    </div>
                    @if (isFieldInvalid('phone')) {
                      <p class="error-text">Enter a valid 10-digit mobile number</p>
                    }
                  </div>
                  
                  <!-- Email -->
                  <div>
                    <label class="label">Email Address *</label>
                    <input 
                      type="email" 
                      formControlName="email" 
                      class="input" 
                      [class.input-error]="isFieldInvalid('email')"
                      placeholder="contact@yourfirm.com"
                    >
                    @if (isFieldInvalid('email')) {
                      <p class="error-text">Please enter a valid email address</p>
                    }
                  </div>
                  
                  <!-- Owner Name -->
                  <div>
                    <label class="label">Your Name *</label>
                    <input 
                      type="text" 
                      formControlName="owner_name"
                      class="input"
                      [class.input-error]="isFieldInvalid('owner_name')"
                      placeholder="Your full name"
                    >
                    @if (isFieldInvalid('owner_name')) {
                      <p class="error-text">Your name is required</p>
                    }
                  </div>
                  
                  <!-- Website (Optional) -->
                  <div>
                    <label class="label">Website (Optional)</label>
                    <input 
                      type="url" 
                      formControlName="website"
                      class="input"
                      placeholder="https://yourfirm.com"
                    >
                    <p class="text-xs text-gray-500 mt-1">We'll use this to help personalize your AI assistant</p>
                  </div>
                </div>
              </div>
            }
            
            <!-- Step 3: Review -->
            @if (currentStep() === 3) {
              <div class="p-6 sm:p-8">
                <h2 class="text-xl font-bold text-gray-900 mb-6">Review & Confirm</h2>
                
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
                        <p><span class="text-gray-500">Specialization:</span> <span class="font-medium">{{ getSubdomainName(businessForm.get('domain')?.value, businessForm.get('subdomain')?.value) }}</span></p>
                        <p><span class="text-gray-500">Location:</span> <span class="font-medium">{{ businessForm.get('area')?.value }}, {{ businessForm.get('city')?.value }}</span></p>
                      </div>
                    </div>
                    <div class="space-y-3">
                      <h4 class="font-semibold text-gray-900">Contact</h4>
                      <div class="text-sm space-y-2">
                        <p><span class="text-gray-500">Phone:</span> <span class="font-medium">+91 {{ businessForm.get('phone')?.value }}</span></p>
                        <p><span class="text-gray-500">Email:</span> <span class="font-medium">{{ businessForm.get('email')?.value }}</span></p>
                        <p><span class="text-gray-500">Owner:</span> <span class="font-medium">{{ businessForm.get('owner_name')?.value }}</span></p>
                      </div>
                    </div>
                  </div>
                  
                  <!-- What's Next -->
                  <div class="bg-green-50 border border-green-100 rounded-xl p-4">
                    <h4 class="font-semibold text-green-800 mb-2">🚀 What happens next?</h4>
                    <ul class="text-sm text-green-700 space-y-1">
                      <li>• You'll get immediate access to AI Query Interface</li>
                      <li>• Browse and use tools tailored for {{ getDomainName(businessForm.get('domain')?.value) }}</li>
                      <li>• Upload documents to enhance AI responses (optional)</li>
                      <li>• Request custom tools specific to your practice</li>
                    </ul>
                  </div>
                  
                  <!-- Validation Errors -->
                  @if (getValidationErrors().length > 0) {
                    <div class="bg-amber-50 border border-amber-200 rounded-xl p-4">
                      <div class="flex items-start gap-3">
                        <svg class="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                        </svg>
                        <div class="flex-1">
                          <h4 class="font-semibold text-amber-800 mb-2">Please fix the following:</h4>
                          <ul class="text-sm text-amber-700 space-y-1">
                            @for (error of getValidationErrors(); track error.field) {
                              <li class="flex items-center justify-between">
                                <span>• {{ error.message }}</span>
                                <button type="button" (click)="goToStep(error.step)" class="text-amber-800 underline text-xs font-medium">
                                  Go to Step {{ error.step }}
                                </button>
                              </li>
                            }
                          </ul>
                        </div>
                      </div>
                    </div>
                  }
                  
                  <!-- API Error -->
                  @if (errorMessage()) {
                    <div class="bg-red-50 border border-red-200 rounded-xl p-4">
                      <p class="text-sm text-red-700">{{ errorMessage() }}</p>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- Footer Actions -->
            <div class="px-6 sm:px-8 py-6 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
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
                <button 
                  type="submit" 
                  (click)="onSubmit()" 
                  class="btn-primary btn-md" 
                  [disabled]="isSubmitting() || businessForm.invalid"
                >
                  @if (isSubmitting()) {
                    <svg class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                    </svg>
                    Creating...
                  } @else {
                    Get Started
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/>
                    </svg>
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
  
  // Simplified to 3 steps
  steps = [
    { number: 1, label: 'Business Info' },
    { number: 2, label: 'Contact' },
    { number: 3, label: 'Review' }
  ];
  
  // Simplified form - removed website_url and google_business_url as required
  businessForm: FormGroup = this.fb.group({
    business_name: ['', [Validators.required, Validators.minLength(2)]],
    domain: ['', [Validators.required]],
    subdomain: ['', [Validators.required]],
    city: ['', [Validators.required]],
    area: ['', [Validators.required]],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', [Validators.required, Validators.email]],
    owner_name: ['', [Validators.required]],
    website: ['']  // Optional
  });
  
  availableSubdomains = computed(() => {
    const domainId = this.selectedDomain();
    if (!domainId) return [];
    return getDomainById(domainId)?.subdomains || [];
  });
  
  getDomainName = getDomainName;
  getSubdomainName = getSubdomainName;
  
  constructor() {
    const user = this.authService.currentUser();
    if (user?.name) {
      this.businessForm.patchValue({ owner_name: user.name });
    }
    if (user?.email) {
      this.businessForm.patchValue({ email: user.email });
    }
    if (user?.phone) {
      // Remove +91 prefix if present
      const phone = user.phone.replace(/^\+91/, '');
      this.businessForm.patchValue({ phone });
    }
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
    return `${getDomainName(domain)} → ${getSubdomainName(domain, subdomain)}`;
  }
  
  getValidationErrors(): Array<{ field: string; message: string; step: number }> {
    const errors: Array<{ field: string; message: string; step: number }> = [];
    
    const fieldConfig: Record<string, { message: string; step: number }> = {
      business_name: { message: 'Business name is required', step: 1 },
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
        if (config) {
          errors.push({ field, ...config });
        }
      }
    });
    
    return errors;
  }
  
  goToStep(step: number): void {
    if (step >= 1 && step <= 3) {
      this.currentStep.set(step);
    }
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
      category: f.subdomain,
      city: f.city,
      area: f.area,
      whatsapp_number: f.phone,  // Using phone as primary contact
      email: f.email,
      owner_name: f.owner_name,
      website: f.website || undefined
    };
    
    console.log('Registering business:', data);
    
    this.businessService.registerBusiness(data).subscribe({
      next: (result) => {
        console.log('Business registered:', result);
        
        // Update auth service with new tokens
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
          message: 'Your business is ready. Start exploring your AI tools!' 
        });
        this.router.navigate(['/my/dashboard']);
      },
      error: (err) => {
        console.error('Registration error:', err);
        this.isSubmitting.set(false);
        
        const msg = err instanceof Error ? err.message : 'Registration failed. Please try again.';
        this.errorMessage.set(msg);
        this.toast.error({ title: 'Registration Failed', message: msg });
      }
    });
  }
}
