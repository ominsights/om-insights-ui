/**
 * Login Component
 * Modern, beautiful login page
 */

import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule],
  template: `
    <div class="min-h-screen flex">
      <!-- Left Side - Form -->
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
            <h1 class="text-3xl font-bold text-gray-900 mb-2">Welcome back! 👋</h1>
            <p class="text-gray-600">Sign in to manage your business assistant</p>
          </div>
          
          <!-- Demo Credentials Notice -->
          <div class="bg-blue-50 border border-blue-100 rounded-xl p-4 mb-6">
            <p class="text-sm text-blue-800 font-medium mb-2">🔑 Test Credentials:</p>
            <div class="text-sm text-blue-700 space-y-1">
              <p><strong>Admin:</strong> <span class="font-mono bg-blue-100 px-1.5 py-0.5 rounded">admin&#64;demo.ominsights.in</span> / <span class="font-mono bg-blue-100 px-1.5 py-0.5 rounded">Demo&#64;Admin123</span></p>
              <p><strong>Owner:</strong> <span class="font-mono bg-blue-100 px-1.5 py-0.5 rounded">owner&#64;demo.ominsights.in</span> / <span class="font-mono bg-blue-100 px-1.5 py-0.5 rounded">Demo&#64;Owner123</span></p>
            </div>
          </div>
          
          <!-- Login Form -->
          <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="space-y-6">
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
                <p class="error-text">
                  <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
                  </svg>
                  Please enter a valid email address
                </p>
              }
            </div>
            
            <!-- Password -->
            <div>
              <div class="flex items-center justify-between mb-2">
                <label class="label mb-0">Password</label>
                <a href="#" class="text-sm text-blue-600 hover:text-blue-700 font-medium">
                  Forgot password?
                </a>
              </div>
              <div class="relative">
                <input 
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  class="input pr-12"
                  [class.input-error]="isFieldInvalid('password')"
                  placeholder="••••••••"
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
              @if (isFieldInvalid('password')) {
                <p class="error-text">
                  <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
                  </svg>
                  Password is required
                </p>
              }
            </div>
            
            <!-- Error Message -->
            @if (errorMessage()) {
              <div class="bg-red-50 border border-red-100 rounded-xl p-4">
                <p class="text-sm text-red-700 flex items-center gap-2">
                  <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"/>
                  </svg>
                  {{ errorMessage() }}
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
                Signing in...
              } @else {
                Sign In
              }
            </button>
          </form>
          
          <!-- Register Link -->
          <p class="mt-8 text-center text-gray-600">
            Don't have an account? 
            <a routerLink="/register" class="text-blue-600 hover:text-blue-700 font-semibold">
              Register your business
            </a>
          </p>
        </div>
      </div>
      
      <!-- Right Side - Illustration -->
      <div class="hidden lg:flex flex-1 gradient-primary items-center justify-center p-12 relative overflow-hidden">
        <!-- Background Pattern -->
        <div class="absolute inset-0 opacity-10">
          <div class="absolute top-20 right-20 w-64 h-64 rounded-full border-2 border-white"></div>
          <div class="absolute bottom-20 left-20 w-96 h-96 rounded-full border-2 border-white"></div>
          <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full border-2 border-white"></div>
        </div>
        
        <div class="relative z-10 text-center text-white max-w-lg">
          <!-- WhatsApp Icon -->
          <div class="w-24 h-24 rounded-3xl bg-white/20 backdrop-blur-xl flex items-center justify-center mx-auto mb-8 animate-float">
            <img src="app/assets/whatsapp.png" alt="WhatsApp" class="w-14 h-14">
          </div>
          
          <h2 class="text-3xl font-bold mb-4">
            Your AI Assistant is Waiting
          </h2>
          <p class="text-xl text-white/80 leading-relaxed">
            Sign in to see how your WhatsApp assistant is helping customers while you're away.
          </p>
          
          <!-- Stats -->
          <div class="grid grid-cols-3 gap-6 mt-12">
            <div class="bg-white/10 backdrop-blur-xl rounded-2xl p-4">
              <p class="text-3xl font-bold">24/7</p>
              <p class="text-sm text-white/70">Always Online</p>
            </div>
            <div class="bg-white/10 backdrop-blur-xl rounded-2xl p-4">
              <p class="text-3xl font-bold">&lt;3s</p>
              <p class="text-sm text-white/70">Response Time</p>
            </div>
            <div class="bg-white/10 backdrop-blur-xl rounded-2xl p-4">
              <p class="text-3xl font-bold">100%</p>
              <p class="text-sm text-white/70">Accurate</p>
            </div>
          </div>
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
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  
  showPassword = signal(false);
  isLoading = signal(false);
  errorMessage = signal('');
  
  loginForm: FormGroup = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });
  
  isFieldInvalid(field: string): boolean {
    const control = this.loginForm.get(field);
    return !!(control && control.invalid && control.touched);
  }
  
  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    
    this.isLoading.set(true);
    this.errorMessage.set('');
    
    this.authService.login(this.loginForm.value).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.success) {
          this.toast.success({ title: 'Welcome back!', message: `Logged in as ${response.user.name}` });
          
          // Redirect based on role
          if (response.user.role === 'admin' || response.user.role === 'super_admin') {
            this.router.navigate(['/admin/dashboard']);
          } else {
            this.router.navigate(['/my/dashboard']);
          }
        } else {
          this.errorMessage.set(response.message || 'Login failed');
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message || 'An error occurred');
      }
    });
  }
}
