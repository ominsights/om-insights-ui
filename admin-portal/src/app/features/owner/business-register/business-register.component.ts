/**
 * Business Registration Component
 * Multi-step form with Domain → Subdomain → Data Sources → Contact → Review
 * Supports AI Business Enrichment with website/Google URLs and document uploads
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
        <div class="flex items-center justify-center gap-2 sm:gap-4 mb-8 overflow-x-auto pb-2">
          @for (step of steps; track step.number; let i = $index) {
            <div class="flex items-center flex-shrink-0">
              <div 
                class="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold transition-all text-sm sm:text-base"
                [class]="currentStep() >= step.number ? 'gradient-primary text-white' : 'bg-gray-200 text-gray-500'"
              >
                @if (currentStep() > step.number) {
                  <svg class="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                  </svg>
                } @else {
                  {{ step.number }}
                }
              </div>
              @if (i < steps.length - 1) {
                <div 
                  class="w-8 sm:w-12 h-1 mx-1 sm:mx-2 rounded-full transition-all"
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
              <div class="p-6 sm:p-8">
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
                  
                  <!-- Subdomain Selection -->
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
                      <input type="text" formControlName="city" class="input" [class.input-error]="isFieldInvalid('city')" placeholder="e.g., Hyderabad">
                    </div>
                    <div>
                      <label class="label">Area *</label>
                      <input type="text" formControlName="area" class="input" [class.input-error]="isFieldInvalid('area')" placeholder="e.g., Banjara Hills">
                    </div>
                  </div>
                  
                  <!-- Full Address -->
                  <div>
                    <label class="label">Full Address (Optional)</label>
                    <textarea formControlName="address" class="input min-h-[80px]" placeholder="Street address, landmark, etc."></textarea>
                  </div>
                </div>
              </div>
            }

            <!-- Step 2: Data Sources (NEW - for AI Enrichment) -->
            @if (currentStep() === 2) {
              <div class="p-6 sm:p-8">
                <h2 class="text-xl font-bold text-gray-900 mb-2">Help us learn about your business</h2>
                <p class="text-gray-600 mb-6">We'll use AI to automatically extract your menu, services, hours, and more</p>
                
                <div class="space-y-6">
                  <!-- Website URL -->
                  <div>
                    <label class="label">Website URL *</label>
                    <div class="relative">
                      <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"/>
                        </svg>
                      </div>
                      <input 
                        type="url" 
                        formControlName="website_url"
                        class="input pl-12"
                        [class.input-error]="isFieldInvalid('website_url')"
                        placeholder="https://yourbusiness.com"
                      >
                    </div>
                    <p class="text-xs text-gray-500 mt-1.5">We'll extract your menu, services, and business info</p>
                    @if (isFieldInvalid('website_url')) {
                      <p class="error-text">Please enter a valid website URL</p>
                    }
                  </div>
                  
                  <!-- Google Business URL -->
                  <div>
                    <label class="label">Google Business Link *</label>
                    <div class="relative">
                      <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <svg class="w-5 h-5 text-gray-400" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                        </svg>
                      </div>
                      <input 
                        type="url" 
                        formControlName="google_business_url"
                        class="input pl-12"
                        [class.input-error]="isFieldInvalid('google_business_url')"
                        placeholder="https://google.com/maps/place/your-business"
                      >
                    </div>
                    <p class="text-xs text-gray-500 mt-1.5">We'll get your hours, reviews, and photos from Google</p>
                    @if (isFieldInvalid('google_business_url')) {
                      <p class="error-text">Please enter a valid Google Maps or Google Search URL</p>
                    }
                  </div>
                  
                  <!-- Document Upload -->
                  <div>
                    <label class="label">Upload Documents (Optional)</label>
                    <p class="text-sm text-gray-500 mb-3">Menu, price list, brochures - helps AI answer better</p>
                    
                    <div 
                      class="border-2 border-dashed rounded-xl p-6 text-center transition-all"
                      [class]="isDragging() ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'"
                      (dragover)="onDragOver($event)"
                      (dragleave)="onDragLeave($event)"
                      (drop)="onDrop($event)"
                    >
                      <input 
                        type="file" 
                        #fileInput
                        class="hidden" 
                        multiple 
                        accept=".pdf,.png,.jpg,.jpeg"
                        (change)="onFileSelect($event)"
                      >
                      
                      @if (uploadedFiles().length === 0) {
                        <div class="space-y-2">
                          <div class="w-12 h-12 mx-auto rounded-full bg-gray-100 flex items-center justify-center">
                            <svg class="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/>
                            </svg>
                          </div>
                          <p class="text-sm text-gray-600">
                            <button type="button" (click)="fileInput.click()" class="text-blue-600 font-medium hover:text-blue-700">
                              Click to upload
                            </button>
                            or drag and drop
                          </p>
                          <p class="text-xs text-gray-500">PDF, PNG, JPG up to 10MB each (max 5 files)</p>
                        </div>
                      } @else {
                        <div class="space-y-2">
                          @for (file of uploadedFiles(); track file.name; let i = $index) {
                            <div class="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                              <div class="flex items-center gap-3">
                                <div class="w-8 h-8 rounded bg-blue-100 flex items-center justify-center">
                                  <svg class="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                                  </svg>
                                </div>
                                <div class="text-left">
                                  <p class="text-sm font-medium text-gray-900 truncate max-w-[200px]">{{ file.name }}</p>
                                  <p class="text-xs text-gray-500">{{ formatFileSize(file.size) }}</p>
                                </div>
                              </div>
                              <button type="button" (click)="removeFile(i)" class="p-1 hover:bg-gray-200 rounded">
                                <svg class="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                                </svg>
                              </button>
                            </div>
                          }
                          @if (uploadedFiles().length < 5) {
                            <button type="button" (click)="fileInput.click()" class="w-full p-2 text-sm text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                              + Add more files
                            </button>
                          }
                        </div>
                      }
                    </div>
                  </div>
                  
                  <!-- Info Box -->
                  <div class="bg-blue-50 border border-blue-100 rounded-xl p-4">
                    <div class="flex gap-3">
                      <div class="flex-shrink-0">
                        <svg class="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
                        </svg>
                      </div>
                      <div>
                        <h4 class="font-medium text-blue-900 mb-1">What happens next?</h4>
                        <p class="text-sm text-blue-700">Our AI will crawl your website and Google listing to automatically generate your business profile, FAQs, and more. You'll be able to review and edit everything before going live.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            }

            <!-- Step 3: Contact Info -->
            @if (currentStep() === 3) {
              <div class="p-6 sm:p-8">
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
                    <input type="email" formControlName="email" class="input" placeholder="hello@yourbusiness.com">
                  </div>
                  
                  <!-- Owner Name -->
                  <div>
                    <label class="label">Owner Name *</label>
                    <input 
                      type="text" 
                      formControlName="owner_name"
                      class="input"
                      [class.input-error]="isFieldInvalid('owner_name')"
                      placeholder="Your full name"
                    >
                    @if (isFieldInvalid('owner_name')) {
                      <p class="error-text">Owner name is required</p>
                    }
                  </div>
                </div>
              </div>
            }
            
            <!-- Step 4: Review -->
            @if (currentStep() === 4) {
              <div class="p-6 sm:p-8">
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
                        <p><span class="text-gray-500">Owner:</span> <span class="font-medium">{{ businessForm.get('owner_name')?.value }}</span></p>
                      </div>
                    </div>
                  </div>
                  
                  <!-- Data Sources Summary -->
                  <div class="space-y-3">
                    <h4 class="font-semibold text-gray-900">Data Sources for AI</h4>
                    <div class="text-sm space-y-2">
                      <div class="flex items-center gap-2">
                        <svg class="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                        </svg>
                        <span class="text-gray-600">Website:</span>
                        <span class="font-medium text-blue-600 truncate max-w-[200px]">{{ businessForm.get('website_url')?.value }}</span>
                      </div>
                      <div class="flex items-center gap-2">
                        <svg class="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                        </svg>
                        <span class="text-gray-600">Google Business:</span>
                        <span class="font-medium text-blue-600">Linked</span>
                      </div>
                      @if (uploadedFiles().length > 0) {
                        <div class="flex items-center gap-2">
                          <svg class="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
                          </svg>
                          <span class="text-gray-600">Documents:</span>
                          <span class="font-medium">{{ uploadedFiles().length }} file(s)</span>
                        </div>
                      }
                    </div>
                  </div>
                  
                  <!-- What's Next -->
                  <div class="bg-green-50 border border-green-100 rounded-xl p-4">
                    <h4 class="font-semibold text-green-800 mb-2">🚀 What happens next?</h4>
                    <ul class="text-sm text-green-700 space-y-1">
                      <li>• AI will crawl your website and Google listing (2-5 minutes)</li>
                      <li>• You'll review and edit the generated profile</li>
                      <li>• Once approved, your WhatsApp assistant goes live!</li>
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
              
              @if (currentStep() < 4) {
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
                    Setting up AI...
                  } @else {
                    Register & Start AI Setup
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
  uploadedFiles = signal<File[]>([]);
  isDragging = signal(false);
  
  domains = BUSINESS_DOMAINS;
  steps = [
    { number: 1, label: 'Business Info' },
    { number: 2, label: 'Data Sources' },
    { number: 3, label: 'Contact' },
    { number: 4, label: 'Review' }
  ];
  
  businessForm: FormGroup = this.fb.group({
    business_name: ['', [Validators.required, Validators.minLength(2)]],
    domain: ['', [Validators.required]],
    subdomain: ['', [Validators.required]],
    city: ['', [Validators.required]],
    area: ['', [Validators.required]],
    address: [''],
    website_url: ['', [Validators.required, Validators.pattern(/^https?:\/\/.+/)]],
    google_business_url: ['', [Validators.required, Validators.pattern(/^https?:\/\/(www\.)?(google\.com|maps\.google\.com|goo\.gl).*/)]],
    whatsapp: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', [Validators.email]],
    owner_name: ['', [Validators.required]]
  });
  
  availableSubdomains = computed(() => {
    const domainId = this.selectedDomain();
    if (!domainId) return [];
    return getDomainById(domainId)?.subdomains || [];
  });
  
  getDomainName = getDomainName;
  getSubdomainName = getSubdomainName;
  
  constructor() {
    // Pre-fill owner name from user profile
    const user = this.authService.currentUser();
    if (user?.name) {
      this.businessForm.patchValue({ owner_name: user.name });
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
  
  // File upload handlers
  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }
  
  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }
  
  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
    
    const files = event.dataTransfer?.files;
    if (files) {
      this.addFiles(Array.from(files));
    }
  }
  
  onFileSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      this.addFiles(Array.from(input.files));
    }
    input.value = ''; // Reset for re-selection
  }
  
  addFiles(files: File[]): void {
    const validTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
    const maxSize = 10 * 1024 * 1024; // 10MB
    const maxFiles = 5;
    
    const currentFiles = this.uploadedFiles();
    const validFiles = files.filter(file => {
      if (!validTypes.includes(file.type)) {
        this.toast.error({ title: 'Invalid file type', message: `${file.name} is not a PDF or image` });
        return false;
      }
      if (file.size > maxSize) {
        this.toast.error({ title: 'File too large', message: `${file.name} exceeds 10MB limit` });
        return false;
      }
      return true;
    });
    
    const newFiles = [...currentFiles, ...validFiles].slice(0, maxFiles);
    this.uploadedFiles.set(newFiles);
    
    if (currentFiles.length + validFiles.length > maxFiles) {
      this.toast.warning({ title: 'File limit', message: 'Maximum 5 files allowed' });
    }
  }
  
  removeFile(index: number): void {
    const files = [...this.uploadedFiles()];
    files.splice(index, 1);
    this.uploadedFiles.set(files);
  }
  
  formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }
  
  nextStep(): void {
    const stepFields: Record<number, string[]> = {
      1: ['business_name', 'domain', 'subdomain', 'city', 'area'],
      2: ['website_url', 'google_business_url'],
      3: ['whatsapp', 'owner_name']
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
    
    if (isValid && this.currentStep() < 4) {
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
    
    const data = {
      business_name: f.business_name,
      domain: f.domain,
      subdomain: f.subdomain,
      category: f.subdomain,
      city: f.city,
      area: f.area,
      address: f.address || undefined,
      website_url: f.website_url,
      google_business_url: f.google_business_url,
      whatsapp_number: f.whatsapp,
      email: f.email || undefined,
      owner_name: f.owner_name
    };
    
    console.log('Submitting business registration with enrichment:', data);
    
    this.businessService.registerBusiness(data).subscribe({
      next: (business) => {
        console.log('Business registered, AI enrichment started:', business);
        if (business?.business_id && business.business_id !== 'pending') {
          this.authService.updateUserBusiness(business.business_id);
        }
        this.isSubmitting.set(false);
        this.toast.success({ 
          title: 'Business Registered!', 
          message: 'AI is now setting up your profile...' 
        });
        this.router.navigate(['/my/dashboard']);
      },
      error: (err) => {
        console.error('Registration error:', err);
        this.isSubmitting.set(false);
        
        let msg = 'Registration failed. Please try again.';
        if (err instanceof Error) {
          msg = err.message;
        } else if (typeof err === 'string') {
          msg = err;
        } else if (err?.error?.detail) {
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
