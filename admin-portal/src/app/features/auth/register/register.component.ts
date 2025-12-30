/**
 * Register Component
 * Account registration for business owners
 * 
 * Validation Requirements (must match backend):
 * - name: 2-100 characters
 * - email: Valid email format
 * - phone: 10 digits (auto-adds +91) OR with country code
 * - password: Min 8 chars + 1 uppercase + 1 lowercase + 1 digit
 */

import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, AbstractControl, ValidationErrors } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

// Custom password validator matching backend requirements
function passwordValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (!value) return null;
  
  const errors: ValidationErrors = {};
  
  if (value.length < 8) {
    errors['minlength'] = true;
  }
  if (!/[A-Z]/.test(value)) {
    errors['noUppercase'] = true;
  }
  if (!/[a-z]/.test(value)) {
    errors['noLowercase'] = true;
  }
  if (!/\d/.test(value)) {
    errors['noDigit'] = true;
  }
  
  return Object.keys(errors).length ? errors : null;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule],
  template: `
    <div class="min-h-screen flex">
      <!-- Left Side - Illustration -->
      <div class="hidden lg:flex flex-1 bg-gradient-to-br from-purple-600 to-blue-600 items-center justify-center p-12 relative overflow-hidden">
        <!-- Background Elements -->
        <div class="absolute inset-0 opacity-10">
          <div class="absolute top-10 left-10 w-72 h-72 rounded-full border-2 border-white"></div>
          <div class="absolute bottom-10 right-10 w-96 h-96 rounded-full border-2 border-white"></div>
        </div>
        
        <div class="relative z-10 text-center text-white max-w-lg">
          <!-- Success Icon -->
          <div class="w-24 h-24 rounded-3xl bg-white/20 backdrop-blur-xl flex items-center justify-center mx-auto mb-8 animate-float">
            <img src="success.png" alt="Success" class="w-14 h-14">
          </div>
          
          <h2 class="text-3xl font-bold mb-4">
            Join 500+ Happy Business Owners
          </h2>
          <p class="text-xl text-white/80 leading-relaxed mb-8">
            Create your account and get your AI-powered WhatsApp assistant up and running in minutes.
          </p>
          
          <!-- Benefits -->
          <div class="space-y-4 text-left">
            @for (benefit of benefits; track benefit) {
              <div class="flex items-center gap-3 bg-white/10 backdrop-blur-xl rounded-xl p-4">
                <div class="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                  <svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                  </svg>
                </div>
                <span class="text-white/90">{{ benefit }}</span>
              </div>
            }
          </div>
        </div>
      </div>
      
      <!-- Right Side - Form -->
      <div class="flex-1 flex items-center justify-center p-8 bg-white">
        <div class="w-full max-w-md animate-slide-up">
          <!-- Logo -->
          <div class="flex items-center gap-3 mb-8">
            <a routerLink="/" class="flex items-center gap-3">
              <div class="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center">
                <span class="text-white font-bold text-2xl">O</span>
              </div>
              <span class="text-2xl font-bold text-gray-900">OmInsights</span>
            </a>
          </div>
          
          <!-- Welcome Text -->
          <div class="mb-8">
            <h1 class="text-3xl font-bold text-gray-900 mb-2">Create your account 🚀</h1>
            <p class="text-gray-600">Start your journey to automated customer service</p>
          </div>
          
          <!-- Register Form -->
          <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" class="space-y-5">
            <!-- Name -->
            <div>
              <label class="label">Full Name</label>
              <input 
                type="text" 
                formControlName="name"
                class="input"
                [class.input-error]="isFieldInvalid('name')"
                placeholder="Rahul Sharma"
                maxlength="100"
              >
              @if (isFieldInvalid('name')) {
                <p class="error-text">
                  @if (registerForm.get('name')?.errors?.['required']) {
                    Name is required
                  } @else if (registerForm.get('name')?.errors?.['minlength']) {
                    Name must be at least 2 characters
                  } @else if (registerForm.get('name')?.errors?.['maxlength']) {
                    Name cannot exceed 100 characters
                  }
                </p>
              }
            </div>
            
            <!-- Email -->
            <div>
              <label class="label">Email Address</label>
              <input 
                type="email" 
                formControlName="email"
                class="input"
                [class.input-error]="isFieldInvalid('email')"
                placeholder="you@business.com"
              >
              @if (isFieldInvalid('email')) {
                <p class="error-text">Please enter a valid email address</p>
              }
            </div>
            
            <!-- Phone -->
            <div>
              <label class="label">WhatsApp Number</label>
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
                <p class="error-text">Enter a valid 10-digit mobile number (starting with 6-9)</p>
              }
              <p class="text-xs text-gray-400 mt-1">We'll send OTP to verify this number</p>
            </div>
            
            <!-- Password -->
            <div>
              <label class="label">Password</label>
              <div class="relative">
                <input 
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  class="input pr-12"
                  [class.input-error]="isFieldInvalid('password')"
                  placeholder="e.g., Demo@123"
                >
                <button 
                  type="button"
                  (click)="showPassword.set(!showPassword())"
                  class="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  @if (showPassword()) {
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>
                    </svg>
                  } @else {
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                    </svg>
                  }
                </button>
              </div>
              
              <!-- Password Requirements -->
              @if (registerForm.get('password')?.value || isFieldInvalid('password')) {
                <div class="mt-2 space-y-1">
                  <p class="text-xs font-medium text-gray-500 mb-1">Password must have:</p>
                  <div class="grid grid-cols-2 gap-1">
                    <p class="text-xs flex items-center gap-1" 
                       [class.text-green-600]="!registerForm.get('password')?.errors?.['minlength']"
                       [class.text-red-500]="registerForm.get('password')?.errors?.['minlength']">
                      @if (!registerForm.get('password')?.errors?.['minlength']) {
                        <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/></svg>
                      } @else {
                        <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"/></svg>
                      }
                      8+ characters
                    </p>
                    <p class="text-xs flex items-center gap-1"
                       [class.text-green-600]="!registerForm.get('password')?.errors?.['noUppercase']"
                       [class.text-red-500]="registerForm.get('password')?.errors?.['noUppercase']">
                      @if (!registerForm.get('password')?.errors?.['noUppercase']) {
                        <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/></svg>
                      } @else {
                        <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"/></svg>
                      }
                      1 uppercase (A-Z)
                    </p>
                    <p class="text-xs flex items-center gap-1"
                       [class.text-green-600]="!registerForm.get('password')?.errors?.['noLowercase']"
                       [class.text-red-500]="registerForm.get('password')?.errors?.['noLowercase']">
                      @if (!registerForm.get('password')?.errors?.['noLowercase']) {
                        <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/></svg>
                      } @else {
                        <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"/></svg>
                      }
                      1 lowercase (a-z)
                    </p>
                    <p class="text-xs flex items-center gap-1"
                       [class.text-green-600]="!registerForm.get('password')?.errors?.['noDigit']"
                       [class.text-red-500]="registerForm.get('password')?.errors?.['noDigit']">
                      @if (!registerForm.get('password')?.errors?.['noDigit']) {
                        <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/></svg>
                      } @else {
                        <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"/></svg>
                      }
                      1 digit (0-9)
                    </p>
                  </div>
                </div>
              }
            </div>
            
            <!-- Terms -->
            <div class="flex items-start gap-3">
              <input 
                type="checkbox" 
                formControlName="terms"
                id="terms"
                class="mt-1 w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              >
              <label for="terms" class="text-sm text-gray-600">
                I agree to the 
                <a href="#" class="text-blue-600 hover:underline">Terms of Service</a> 
                and 
                <a href="#" class="text-blue-600 hover:underline">Privacy Policy</a>
              </label>
            </div>
            @if (isFieldInvalid('terms')) {
              <p class="error-text -mt-3">You must accept the terms to continue</p>
            }
            
            <!-- Error Message -->
            @if (errorMessage()) {
              <div class="bg-red-50 border border-red-100 rounded-xl p-4">
                <p class="text-sm text-red-700 flex items-start gap-2">
                  <svg class="w-5 h-5 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                    <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"/>
                  </svg>
                  <span>{{ errorMessage() }}</span>
                </p>
              </div>
            }
            
            <!-- Submit Button -->
            <button 
              type="submit" 
              class="btn-primary btn-lg w-full"
              [disabled]="isLoading()"
            >
              @if (isLoading()) {
                <svg class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Creating account...
              } @else {
                Create Account
              }
            </button>
          </form>
          
          <!-- Login Link -->
          <p class="mt-8 text-center text-gray-600">
            Already have an account? 
            <a routerLink="/login" class="text-blue-600 hover:text-blue-700 font-semibold">
              Sign in
            </a>
          </p>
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
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  
  showPassword = signal(false);
  isLoading = signal(false);
  errorMessage = signal('');
  
  benefits = [
    'Free 14-day trial, no credit card required',
    'Set up in under 10 minutes',
    'Cancel anytime, no questions asked'
  ];
  
  registerForm: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    password: ['', [Validators.required, passwordValidator]],
    terms: [false, [Validators.requiredTrue]]
  });
  
  isFieldInvalid(field: string): boolean {
    const control = this.registerForm.get(field);
    return !!(control && control.invalid && control.touched);
  }
  
  onSubmit(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }
    
    this.isLoading.set(true);
    this.errorMessage.set('');
    
    const formValue = this.registerForm.value;
    const registerData = {
      name: formValue.name.trim(),
      email: formValue.email.trim().toLowerCase(),
      phone: '+91' + formValue.phone,
      password: formValue.password
    };
    
    this.authService.register(registerData).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.success) {
          this.toast.success({ title: 'Account created!', message: 'Welcome to OmInsights' });
          this.router.navigate(['/my/dashboard']);
        } else {
          this.errorMessage.set(response.message || 'Registration failed');
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message || 'An error occurred');
      }
    });
  }
}
