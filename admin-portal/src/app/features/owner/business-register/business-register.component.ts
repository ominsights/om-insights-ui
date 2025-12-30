/**
 * Business Registration Component
 * Multi-step form for registering a new business
 */

import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { BusinessService } from '../../../core/services/business.service';
import { ToastService } from '../../../core/services/toast.service';
import { CATEGORY_MAPPINGS } from '../../../core/models/business.model';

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
        <div class="flex items-center justify-center gap-4 mb-8 animate-slide-up" style="animation-delay: 0.1s">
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
                  class="w-16 h-1 mx-2 rounded-full transition-all"
                  [class]="currentStep() > step.number ? 'gradient-primary' : 'bg-gray-200'"
                ></div>
              }
            </div>
          }
        </div>
        
        <!-- Step Labels -->
        <div class="flex items-center justify-center gap-4 mb-8 text-sm">
          @for (step of steps; track step.number) {
            <span 
              class="px-4 font-medium transition-colors"
              [class]="currentStep() === step.number ? 'text-blue-600' : 'text-gray-400'"
            >
              {{ step.label }}
            </span>
          }
        </div>
        
        <!-- Form Card -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden animate-slide-up" style="animation-delay: 0.2s">
          <form [formGroup]="businessForm" (ngSubmit)="onSubmit()">
            <!-- Step 1: Basic Info -->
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
                      <p class="error-text">Business name is required</p>
                    }
                  </div>
                  
                  <!-- Category -->
                  <div>
                    <label class="label">Business Category *</label>
                    <select 
                      formControlName="category"
                      class="input"
                      [class.input-error]="isFieldInvalid('category')"
                    >
                      <option value="">Select a category</option>
                      @for (cat of categories; track cat.category) {
                        <option [value]="cat.category">{{ cat.displayName }}</option>
                      }
                    </select>
                    @if (isFieldInvalid('category')) {
                      <p class="error-text">Please select a category</p>
                    }
                  </div>
                  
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
                    <label class="label">Full Address</label>
                    <textarea 
                      formControlName="address"
                      class="input min-h-[100px]"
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
                      <div class="w-24 flex items-center justify-center bg-gray-100 border-2 border-gray-200 rounded-xl text-gray-600 font-medium">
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
                    <p class="helper-text">This is the number customers will message</p>
                    @if (isFieldInvalid('whatsapp')) {
                      <p class="error-text">Please enter a valid 10-digit number</p>
                    }
                  </div>
                  
                  <!-- Phone -->
                  <div>
                    <label class="label">Phone Number (Optional)</label>
                    <div class="flex gap-2">
                      <div class="w-24 flex items-center justify-center bg-gray-100 border-2 border-gray-200 rounded-xl text-gray-600 font-medium">
                        +91
                      </div>
                      <input 
                        type="tel" 
                        formControlName="phone"
                        class="input flex-1"
                        placeholder="Landline or alternate number"
                      >
                    </div>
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
                    <p class="helper-text">We'll use this to auto-fill your business information</p>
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
                        <p class="text-gray-600">{{ getCategoryLabel() }}</p>
                        <p class="text-gray-500 text-sm mt-1">
                          {{ businessForm.get('area')?.value }}, {{ businessForm.get('city')?.value }}
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  <!-- Details -->
                  <div class="grid md:grid-cols-2 gap-6">
                    <div class="space-y-4">
                      <h4 class="font-semibold text-gray-900">Business Details</h4>
                      <div class="space-y-3">
                        <div class="flex items-center gap-3 text-gray-600">
                          <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
                          </svg>
                          {{ businessForm.get('business_name')?.value }}
                        </div>
                        <div class="flex items-center gap-3 text-gray-600">
                          <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"/>
                          </svg>
                          {{ getCategoryLabel() }}
                        </div>
                        <div class="flex items-center gap-3 text-gray-600">
                          <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                          </svg>
                          {{ businessForm.get('area')?.value }}, {{ businessForm.get('city')?.value }}
                        </div>
                      </div>
                    </div>
                    
                    <div class="space-y-4">
                      <h4 class="font-semibold text-gray-900">Contact Information</h4>
                      <div class="space-y-3">
                        <div class="flex items-center gap-3 text-gray-600">
                          <svg class="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                          </svg>
                          +91 {{ businessForm.get('whatsapp')?.value }}
                        </div>
                        @if (businessForm.get('email')?.value) {
                          <div class="flex items-center gap-3 text-gray-600">
                            <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                            </svg>
                            {{ businessForm.get('email')?.value }}
                          </div>
                        }
                        @if (businessForm.get('website')?.value) {
                          <div class="flex items-center gap-3 text-gray-600">
                            <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"/>
                            </svg>
                            {{ businessForm.get('website')?.value }}
                          </div>
                        }
                      </div>
                    </div>
                  </div>
                  
                  <!-- What's Next -->
                  <div class="bg-green-50 border border-green-100 rounded-xl p-4">
                    <h4 class="font-semibold text-green-800 mb-2">🎉 What happens next?</h4>
                    <ul class="text-sm text-green-700 space-y-1">
                      <li>• We'll verify your WhatsApp number with an OTP</li>
                      <li>• Your AI assistant will be set up automatically</li>
                      <li>• You can start receiving customer messages immediately</li>
                    </ul>
                  </div>
                </div>
              </div>
            }
            
            <!-- Footer Actions -->
            <div class="px-8 py-6 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
              @if (currentStep() > 1) {
                <button 
                  type="button" 
                  (click)="previousStep()"
                  class="btn-secondary btn-md"
                >
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
                  </svg>
                  Previous
                </button>
              } @else {
                <div></div>
              }
              
              @if (currentStep() < 3) {
                <button 
                  type="button" 
                  (click)="nextStep()"
                  class="btn-primary btn-md"
                >
                  Continue
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
                  </svg>
                </button>
              } @else {
                <button 
                  type="submit" 
                  class="btn-primary btn-md"
                  [disabled]="isSubmitting()"
                >
                  @if (isSubmitting()) {
                    <svg class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Registering...
                  } @else {
                    Register Business
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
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
  styles: [`
    :host {
      display: block;
    }
  `]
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
  
  categories = CATEGORY_MAPPINGS;
  
  steps = [
    { number: 1, label: 'Business Info' },
    { number: 2, label: 'Contact' },
    { number: 3, label: 'Review' }
  ];
  
  businessForm: FormGroup = this.fb.group({
    // Step 1
    business_name: ['', [Validators.required, Validators.minLength(2)]],
    category: ['', [Validators.required]],
    city: ['', [Validators.required]],
    area: ['', [Validators.required]],
    address: [''],
    // Step 2
    whatsapp: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    phone: [''],
    email: ['', [Validators.email]],
    website: ['']
  });
  
  isFieldInvalid(field: string): boolean {
    const control = this.businessForm.get(field);
    return !!(control && control.invalid && control.touched);
  }
  
  getBusinessInitials(): string {
    const name = this.businessForm.get('business_name')?.value || '';
    return name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) || 'BZ';
  }
  
  getCategoryLabel(): string {
    const category = this.businessForm.get('category')?.value;
    const found = this.categories.find(c => c.category === category);
    return found?.displayName || 'Business';
  }
  
  nextStep(): void {
    // Validate current step fields
    const step1Fields = ['business_name', 'category', 'city', 'area'];
    const step2Fields = ['whatsapp'];
    
    const fieldsToValidate = this.currentStep() === 1 ? step1Fields : step2Fields;
    
    let isValid = true;
    fieldsToValidate.forEach(field => {
      const control = this.businessForm.get(field);
      if (control) {
        control.markAsTouched();
        if (control.invalid) {
          isValid = false;
        }
      }
    });
    
    if (isValid && this.currentStep() < 3) {
      this.currentStep.update(s => s + 1);
    }
  }
  
  previousStep(): void {
    if (this.currentStep() > 1) {
      this.currentStep.update(s => s - 1);
    }
  }
  
  onSubmit(): void {
    if (this.businessForm.invalid) {
      this.businessForm.markAllAsTouched();
      return;
    }
    
    this.isSubmitting.set(true);
    this.errorMessage.set('');
    
    const formValue = this.businessForm.value;
    const currentUser = this.authService.currentUser();
    
    const registerData = {
      business_name: formValue.business_name,
      category: formValue.category,
      city: formValue.city,
      area: formValue.area,
      address: formValue.address || undefined,
      whatsapp_number: formValue.whatsapp,
      phone: formValue.phone || undefined,
      email: formValue.email || undefined,
      website: formValue.website || undefined,
      owner_name: currentUser?.name || 'Business Owner'
    };
    
    this.businessService.registerBusiness(registerData).subscribe({
      next: (business) => {
        // Update user with business ID
        this.authService.updateUserBusiness(business.business_id);
        
        this.isSubmitting.set(false);
        this.toast.success({ title: 'Business Registered!', message: 'Your AI assistant is being set up' });
        this.router.navigate(['/my/dashboard']);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        const errorMsg = err.error?.error?.message || err.error?.message || 'Failed to register business';
        this.errorMessage.set(errorMsg);
        this.toast.error({ title: 'Registration Failed', message: errorMsg });
      }
    });
  }
  
  private generateBusinessId(): string {
    const name = this.businessForm.get('business_name')?.value || '';
    const city = this.businessForm.get('city')?.value || '';
    const nameSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 20);
    const citySlug = city.toLowerCase().slice(0, 3);
    return `${nameSlug}_${citySlug}_${Date.now().toString().slice(-3)}`;
  }
}
