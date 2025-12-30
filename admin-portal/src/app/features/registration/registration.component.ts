/**
 * Registration Component
 * Multi-step business registration wizard with beautiful UI
 */

import { Component, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { BusinessStore } from '../../core/store';
import { BUSINESS_CATEGORIES, INDIAN_CITIES, PHONE_REGEX, URL_REGEX } from '../../core/config/app.config';
import { 
  CardComponent, 
  ButtonComponent, 
  InputComponent, 
  SelectComponent,
  SpinnerComponent 
} from '../../shared/components';

type RegistrationStep = 'form' | 'otp' | 'success';

@Component({
  selector: 'app-registration',
  standalone: true,
  imports: [
    CommonModule, RouterModule, ReactiveFormsModule, LucideAngularModule,
    CardComponent, ButtonComponent, InputComponent, SelectComponent, SpinnerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen gradient-mesh py-8 px-4 relative overflow-hidden">
      <!-- Animated Background Elements -->
      <div class="absolute inset-0 overflow-hidden pointer-events-none">
        <div class="absolute top-20 left-10 w-72 h-72 bg-blue-400/10 rounded-full blur-3xl animate-float"></div>
        <div class="absolute bottom-20 right-10 w-96 h-96 bg-purple-400/10 rounded-full blur-3xl animate-float" style="animation-delay: 1s"></div>
        <div class="absolute top-1/2 left-1/2 w-64 h-64 bg-pink-400/10 rounded-full blur-3xl animate-float" style="animation-delay: 2s"></div>
      </div>
      
      <div class="max-w-4xl mx-auto relative z-10">
        <!-- Header -->
        <div class="text-center mb-10 animate-slide-up">
          <div class="relative inline-block mb-6">
            <div class="w-20 h-20 rounded-3xl gradient-primary flex items-center justify-center shadow-2xl shadow-blue-500/30 animate-float">
              <svg class="w-10 h-10 text-white" viewBox="0 0 24 24" fill="none">
                <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M2 17L12 22L22 17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M2 12L12 17L22 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <div class="absolute -bottom-1 -right-1 w-6 h-6 bg-emerald-500 rounded-full border-4 border-white flex items-center justify-center">
              <lucide-icon name="plus" [size]="12" class="text-white"></lucide-icon>
            </div>
            <!-- Decorative rings -->
            <div class="absolute inset-0 -z-10">
              <div class="absolute inset-0 rounded-3xl border-2 border-blue-200 scale-110 animate-ping opacity-20"></div>
              <div class="absolute inset-0 rounded-3xl border-2 border-purple-200 scale-125 animate-ping opacity-10" style="animation-delay: 0.5s"></div>
            </div>
          </div>
          <h1 class="text-3xl lg:text-4xl font-bold text-gray-900 mb-3">Register Your Business</h1>
          <p class="text-gray-500 text-lg max-w-md mx-auto">Get your AI-powered WhatsApp assistant up and running in minutes</p>
          <div class="flex flex-wrap items-center justify-center gap-3 mt-6">
            <span class="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-gray-100 text-sm">
              <lucide-icon name="zap" [size]="16" class="text-amber-500"></lucide-icon>
              <span class="text-gray-600">Instant Setup</span>
            </span>
            <span class="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-gray-100 text-sm">
              <lucide-icon name="shield-check" [size]="16" class="text-emerald-500"></lucide-icon>
              <span class="text-gray-600">Secure</span>
            </span>
            <span class="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-gray-100 text-sm">
              <lucide-icon name="headphones" [size]="16" class="text-blue-500"></lucide-icon>
              <span class="text-gray-600">24/7 Support</span>
            </span>
          </div>
        </div>

        <!-- Progress Steps -->
        <div class="flex items-center justify-center mb-10">
          @for (step of steps; track step.id; let i = $index) {
            <div class="flex items-center">
              <div class="flex flex-col items-center">
                <div [class]="getStepClasses(step.id)" class="w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg transition-all duration-300 shadow-lg">
                  @if (isStepComplete(step.id)) {
                    <lucide-icon name="check" [size]="24"></lucide-icon>
                  } @else {
                    {{ i + 1 }}
                  }
                </div>
                <span [class]="currentStep() === step.id ? 'text-blue-600 font-semibold' : 'text-gray-400'" class="mt-2 text-sm hidden sm:block">{{ step.label }}</span>
              </div>
              @if (i < steps.length - 1) {
                <div class="w-16 lg:w-24 h-1 mx-2 rounded-full" [class]="isStepComplete(step.id) ? 'bg-gradient-to-r from-blue-500 to-purple-500' : 'bg-gray-200'"></div>
              }
            </div>
          }
        </div>

        <!-- Main Content -->
        <div class="grid grid-cols-1 lg:grid-cols-5 gap-8">
          <!-- Form Section -->
          <div class="lg:col-span-3">
            <div class="glass-card p-8 animate-scale-in">
              @switch (currentStep()) {
                @case ('form') {
                  <form [formGroup]="registrationForm" (ngSubmit)="onSubmitForm()">
                    <div class="flex items-center gap-3 mb-6">
                      <div class="p-3 bg-blue-100 rounded-xl">
                        <lucide-icon name="building-2" [size]="24" class="text-blue-600"></lucide-icon>
                      </div>
                      <div>
                        <h2 class="text-xl font-bold text-gray-900">Business Details</h2>
                        <p class="text-sm text-gray-500">Tell us about your business</p>
                      </div>
                    </div>
                    
                    <div class="space-y-5">
                      <app-input label="Business Name" placeholder="e.g., Drunken Monkey Cafe" formControlName="business_name" [required]="true" [error]="getError('business_name')" iconLeft="building-2"></app-input>
                      <app-select label="Business Category" placeholder="Select a category" formControlName="category" [options]="categoryOptions" [required]="true" [error]="getError('category')"></app-select>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <app-select label="City" placeholder="Select city" formControlName="city" [options]="cityOptions" [required]="true" [error]="getError('city')"></app-select>
                        <app-input label="Area / Locality" placeholder="e.g., Banjara Hills" formControlName="area" [required]="true" [error]="getError('area')"></app-input>
                      </div>
                      <app-input label="WhatsApp Business Number" placeholder="+91 98765 43210" formControlName="whatsapp_number" type="tel" [required]="true" [error]="getError('whatsapp_number')" iconLeft="phone" hint="We'll send a verification code to this number"></app-input>
                      
                      <div class="pt-6 border-t border-gray-100">
                        <div class="flex items-center gap-3 mb-4">
                          <div class="p-2 bg-purple-100 rounded-lg"><lucide-icon name="user" [size]="18" class="text-purple-600"></lucide-icon></div>
                          <h3 class="font-semibold text-gray-900">Owner Details</h3>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <app-input label="Owner Name" placeholder="Your full name" formControlName="owner_name" [required]="true" [error]="getError('owner_name')" iconLeft="user"></app-input>
                          <app-input label="Email (Optional)" placeholder="you@example.com" formControlName="owner_email" type="email" [error]="getError('owner_email')" iconLeft="mail"></app-input>
                        </div>
                      </div>
                      
                      <div class="pt-6 border-t border-gray-100">
                        <div class="flex items-center gap-3 mb-4">
                          <div class="p-2 bg-emerald-100 rounded-lg"><lucide-icon name="globe" [size]="18" class="text-emerald-600"></lucide-icon></div>
                          <div><h3 class="font-semibold text-gray-900">Additional Info</h3><p class="text-xs text-gray-500">Optional - helps us auto-fill data</p></div>
                        </div>
                        <div class="space-y-4">
                          <app-input label="Website URL" placeholder="https://yourbusiness.com" formControlName="website_url" type="url" [error]="getError('website_url')" iconLeft="globe"></app-input>
                          <app-input label="Google Maps URL" placeholder="https://maps.google.com/..." formControlName="google_maps_url" type="url" [error]="getError('google_maps_url')" iconLeft="map-pin"></app-input>
                        </div>
                      </div>
                    </div>
                    
                    <div class="mt-8 flex items-center justify-between">
                      <a routerLink="/dashboard" class="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1"><lucide-icon name="arrow-left" [size]="16"></lucide-icon> Back</a>
                      <button type="submit" [disabled]="registrationForm.invalid || store.isSaving()" class="btn-primary btn-lg">
                        @if (store.isSaving()) {
                          <lucide-icon name="loader-2" [size]="20" class="animate-spin"></lucide-icon>
                        }
                        Continue <lucide-icon name="arrow-right" [size]="20"></lucide-icon>
                      </button>
                    </div>
                  </form>
                }

                @case ('otp') {
                  <div class="text-center py-8">
                    <div class="relative inline-block mb-6">
                      <div class="w-24 h-24 rounded-3xl bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center mx-auto">
                        <lucide-icon name="smartphone" [size]="48" class="text-blue-600"></lucide-icon>
                      </div>
                      <div class="absolute -top-2 -right-2 w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shadow-lg animate-bounce">
                        <lucide-icon name="message-circle" [size]="20" class="text-white"></lucide-icon>
                      </div>
                    </div>
                    <h2 class="text-2xl font-bold text-gray-900 mb-2">Verify Your WhatsApp</h2>
                    <p class="text-gray-500 mb-8">We've sent a 6-digit code to<br><span class="font-semibold text-gray-900">{{ store.otpSentTo() }}</span></p>
                    
                    <div class="max-w-sm mx-auto mb-8">
                      <div class="flex gap-3 justify-center">
                        @for (i of [0,1,2,3,4,5]; track i) {
                          <input type="text" maxlength="1" [id]="'otp-' + i" (input)="onOtpInput($event, i)" (keydown)="onOtpKeydown($event, i)" (paste)="onOtpPaste($event)"
                            class="w-14 h-16 text-center text-2xl font-bold border-2 border-gray-200 rounded-2xl bg-gray-50 focus:bg-white focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"/>
                        }
                      </div>
                    </div>
                    
                    @if (store.error()) {
                      <div class="mb-6 p-4 bg-red-50 border border-red-100 rounded-xl text-red-600 text-sm">{{ store.error() }}</div>
                    }
                    
                    <button [disabled]="otpValue().length !== 6 || store.isSaving()" (click)="onVerifyOtp()" class="btn-primary btn-lg mb-6">
                      @if (store.isSaving()) { <lucide-icon name="loader-2" [size]="20" class="animate-spin"></lucide-icon> }
                      Verify Code
                    </button>
                    
                    <p class="text-sm text-gray-500">
                      Didn't receive the code?
                      <button [disabled]="resendCooldown() > 0" (click)="onResendOtp()" class="text-blue-600 hover:text-blue-700 font-semibold ml-1">
                        @if (resendCooldown() > 0) { Resend in {{ resendCooldown() }}s } @else { Resend }
                      </button>
                    </p>
                  </div>
                }
                
                @case ('success') {
                  <div class="text-center py-12">
                    <div class="relative inline-block mb-8">
                      <div class="w-28 h-28 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center mx-auto shadow-2xl shadow-emerald-500/30 animate-scale-in">
                        <lucide-icon name="check" [size]="56" class="text-white"></lucide-icon>
                      </div>
                      <div class="absolute -bottom-2 left-1/2 -translate-x-1/2 px-4 py-1 bg-white rounded-full shadow-lg border border-gray-100">
                        <span class="text-sm font-semibold text-emerald-600">Success!</span>
                      </div>
                    </div>
                    <h2 class="text-3xl font-bold text-gray-900 mb-3">Registration Complete!</h2>
                    <p class="text-gray-500 mb-8 max-w-md mx-auto text-lg">Your business has been registered. Our team will review and activate your AI assistant shortly.</p>
                    
                    <div class="flex flex-col sm:flex-row gap-4 justify-center">
                      <button (click)="onRegisterAnother()" class="btn-secondary btn-lg"><lucide-icon name="plus" [size]="20"></lucide-icon> Register Another</button>
                      <a routerLink="/dashboard" class="btn-primary btn-lg"><lucide-icon name="layout-dashboard" [size]="20"></lucide-icon> Go to Dashboard</a>
                    </div>
                  </div>
                }
              }
            </div>
          </div>

          <!-- Info Sidebar -->
          <div class="lg:col-span-2 space-y-6">
            <!-- Why OmInsights Card -->
            <div class="glass-card p-6">
              <h3 class="font-bold text-gray-900 mb-4 flex items-center gap-2">
                <lucide-icon name="sparkles" [size]="20" class="text-amber-500"></lucide-icon>
                Why OmInsights?
              </h3>
              <div class="space-y-4">
                <div class="flex gap-3">
                  <div class="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0">
                    <lucide-icon name="bot" [size]="20" class="text-blue-600"></lucide-icon>
                  </div>
                  <div><p class="font-semibold text-gray-900 text-sm">AI-Powered Support</p><p class="text-xs text-gray-500">24/7 intelligent customer assistance</p></div>
                </div>
                <div class="flex gap-3">
                  <div class="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center flex-shrink-0">
                    <lucide-icon name="message-circle" [size]="20" class="text-emerald-600"></lucide-icon>
                  </div>
                  <div><p class="font-semibold text-gray-900 text-sm">WhatsApp Native</p><p class="text-xs text-gray-500">Meet customers where they are</p></div>
                </div>
                <div class="flex gap-3">
                  <div class="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center flex-shrink-0">
                    <lucide-icon name="trending-up" [size]="20" class="text-purple-600"></lucide-icon>
                  </div>
                  <div><p class="font-semibold text-gray-900 text-sm">Grow Your Business</p><p class="text-xs text-gray-500">Increase sales & satisfaction</p></div>
                </div>
              </div>
            </div>
            
            <!-- Testimonial Card -->
            <div class="glass-card p-6 bg-gradient-to-br from-blue-50 to-purple-50">
              <div class="flex items-center gap-3 mb-4">
                <div class="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold">R</div>
                <div><p class="font-semibold text-gray-900">Rahul Sharma</p><p class="text-xs text-gray-500">Cafe Owner, Hyderabad</p></div>
              </div>
              <p class="text-sm text-gray-600 italic">"OmInsights transformed how we handle customer queries. Our response time went from hours to seconds!"</p>
              <div class="flex items-center gap-1 mt-3">
                @for (i of [1,2,3,4,5]; track i) {
                  <lucide-icon name="star" [size]="16" class="text-amber-400 fill-amber-400"></lucide-icon>
                }
              </div>
            </div>
            
            <!-- Stats Card -->
            <div class="glass-card p-6">
              <h3 class="font-bold text-gray-900 mb-4">Trusted by SMBs</h3>
              <div class="grid grid-cols-2 gap-4">
                <div class="text-center p-3 bg-gray-50 rounded-xl">
                  <p class="text-2xl font-bold text-gradient">500+</p>
                  <p class="text-xs text-gray-500">Businesses</p>
                </div>
                <div class="text-center p-3 bg-gray-50 rounded-xl">
                  <p class="text-2xl font-bold text-gradient">1M+</p>
                  <p class="text-xs text-gray-500">Messages</p>
                </div>
                <div class="text-center p-3 bg-gray-50 rounded-xl">
                  <p class="text-2xl font-bold text-gradient">98%</p>
                  <p class="text-xs text-gray-500">Satisfaction</p>
                </div>
                <div class="text-center p-3 bg-gray-50 rounded-xl">
                  <p class="text-2xl font-bold text-gradient">24/7</p>
                  <p class="text-xs text-gray-500">Availability</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class RegistrationComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  readonly store = inject(BusinessStore);
  
  readonly steps = [
    { id: 'form' as const, label: 'Business Details' },
    { id: 'otp' as const, label: 'Verification' },
    { id: 'success' as const, label: 'Complete' },
  ];
  
  readonly currentStep = computed<RegistrationStep>(() => {
    const storeStep = this.store.registrationStep();
    if (storeStep === 'complete') return 'success';
    return storeStep ?? 'form';
  });
  
  readonly otpValue = signal('');
  readonly resendCooldown = signal(0);
  
  readonly registrationForm: FormGroup = this.fb.group({
    business_name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    category: ['', Validators.required],
    city: ['', Validators.required],
    area: ['', [Validators.required, Validators.minLength(2)]],
    whatsapp_number: ['', [Validators.required, Validators.pattern(PHONE_REGEX)]],
    owner_name: ['', [Validators.required, Validators.minLength(2)]],
    owner_email: ['', [Validators.email]],
    website_url: ['', [Validators.pattern(URL_REGEX)]],
    google_maps_url: ['', [Validators.pattern(URL_REGEX)]],
  });
  
  readonly categoryOptions = BUSINESS_CATEGORIES.map(c => ({ value: c.value, label: c.label }));
  readonly cityOptions = INDIAN_CITIES.map(city => ({ value: city, label: city }));
  
  getStepClasses(stepId: RegistrationStep): string {
    const current = this.currentStep();
    const stepIndex = this.steps.findIndex(s => s.id === stepId);
    const currentIndex = this.steps.findIndex(s => s.id === current);
    if (stepIndex < currentIndex || (current === 'success' && stepId !== 'success')) return 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-blue-500/30';
    if (stepId === current) return 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-blue-500/30';
    return 'bg-gray-100 text-gray-400';
  }
  
  isStepComplete(stepId: RegistrationStep): boolean {
    const current = this.currentStep();
    const stepIndex = this.steps.findIndex(s => s.id === stepId);
    const currentIndex = this.steps.findIndex(s => s.id === current);
    return stepIndex < currentIndex;
  }
  
  getError(field: string): string | undefined {
    const control = this.registrationForm.get(field);
    if (control?.touched && control?.errors) {
      if (control.errors['required']) return 'This field is required';
      if (control.errors['minlength']) return `Minimum ${control.errors['minlength'].requiredLength} characters`;
      if (control.errors['maxlength']) return `Maximum ${control.errors['maxlength'].requiredLength} characters`;
      if (control.errors['email']) return 'Invalid email address';
      if (control.errors['pattern']) {
        if (field === 'whatsapp_number') return 'Enter valid Indian number (+91...)';
        return 'Invalid format';
      }
    }
    return undefined;
  }
  
  onSubmitForm(): void {
    if (this.registrationForm.valid) {
      const formValue = this.registrationForm.value;
      let phone = formValue.whatsapp_number.replace(/\s/g, '');
      if (!phone.startsWith('+91')) phone = '+91' + phone.replace(/^0/, '');
      this.store.register({ ...formValue, whatsapp_number: phone });
    } else {
      this.registrationForm.markAllAsTouched();
    }
  }
  
  onOtpInput(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const value = input.value;
    const currentOtp = this.otpValue().split('');
    currentOtp[index] = value;
    this.otpValue.set(currentOtp.join(''));
    if (value && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`) as HTMLInputElement;
      nextInput?.focus();
    }
  }
  
  onOtpKeydown(event: KeyboardEvent, index: number): void {
    if (event.key === 'Backspace' && index > 0) {
      const input = event.target as HTMLInputElement;
      if (!input.value) {
        const prevInput = document.getElementById(`otp-${index - 1}`) as HTMLInputElement;
        prevInput?.focus();
      }
    }
  }
  
  onOtpPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const pastedData = event.clipboardData?.getData('text') || '';
    const digits = pastedData.replace(/\D/g, '').slice(0, 6);
    this.otpValue.set(digits);
    digits.split('').forEach((digit, i) => {
      const input = document.getElementById(`otp-${i}`) as HTMLInputElement;
      if (input) input.value = digit;
    });
    const focusIndex = Math.min(digits.length, 5);
    const focusInput = document.getElementById(`otp-${focusIndex}`) as HTMLInputElement;
    focusInput?.focus();
  }
  
  onVerifyOtp(): void {
    if (this.otpValue().length === 6) this.store.verifyOtp(this.otpValue());
  }
  
  onResendOtp(): void {
    this.store.resendOtp();
    this.startResendCooldown();
  }
  
  private startResendCooldown(): void {
    this.resendCooldown.set(60);
    const interval = setInterval(() => {
      this.resendCooldown.update(v => {
        if (v <= 1) { clearInterval(interval); return 0; }
        return v - 1;
      });
    }, 1000);
  }
  
  onRegisterAnother(): void {
    this.store.resetRegistration();
    this.registrationForm.reset();
    this.otpValue.set('');
  }
}
