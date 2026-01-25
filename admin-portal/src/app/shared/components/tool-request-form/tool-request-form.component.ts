/**
 * Tool Request Form Component
 * Modal form for submitting tool requests
 * 
 * Used in:
 * - Dashboard (via "Request a Tool" button)
 * - Business Review flow
 * 
 * Design: Simple, SMB-friendly form with clear labels
 */

import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToolService } from '../../../core/services/tool.service';
import { CreateToolRequestInput, ToolRequestFrequency } from '../../../core/models/tool.model';

@Component({
  selector: 'app-tool-request-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" (click)="onBackdropClick($event)">
      <div class="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto" (click)="$event.stopPropagation()">
        <!-- Header -->
        <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 class="text-xl font-bold text-gray-900">Request a Tool</h2>
            <p class="text-sm text-gray-500 mt-1">Tell us what you need, we'll build it!</p>
          </div>
          <button 
            (click)="close.emit()" 
            class="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Close"
          >
            <svg class="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <!-- Form -->
        <form (ngSubmit)="onSubmit()" class="p-6 space-y-5">
          <!-- What tool do you need? -->
          <div>
            <label for="request_text" class="block text-sm font-medium text-gray-700 mb-2">
              What tool do you need? <span class="text-red-500">*</span>
            </label>
            <textarea
              id="request_text"
              [(ngModel)]="formData.request_text"
              name="request_text"
              rows="3"
              class="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
              placeholder="e.g., I need a tool to compare two contracts and highlight differences"
              required
              minlength="10"
              maxlength="1000"
            ></textarea>
            <p class="text-xs text-gray-500 mt-1">{{ formData.request_text.length }}/1000 characters</p>
          </div>

          <!-- How would you use it? -->
          <div>
            <label for="use_case" class="block text-sm font-medium text-gray-700 mb-2">
              How would you use it?
            </label>
            <textarea
              id="use_case"
              [(ngModel)]="formData.use_case"
              name="use_case"
              rows="2"
              class="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
              placeholder="e.g., I often need to compare old and new versions of contracts"
              maxlength="500"
            ></textarea>
          </div>

          <!-- How often would you use it? -->
          <div>
            <label for="frequency" class="block text-sm font-medium text-gray-700 mb-2">
              How often would you use it?
            </label>
            <select
              id="frequency"
              [(ngModel)]="formData.frequency"
              name="frequency"
              class="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
            >
              <option value="">Select frequency</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="occasionally">Occasionally</option>
            </select>
          </div>

          <!-- What do you do currently? -->
          <div>
            <label for="current_workaround" class="block text-sm font-medium text-gray-700 mb-2">
              What do you do currently? (without this tool)
            </label>
            <textarea
              id="current_workaround"
              [(ngModel)]="formData.current_workaround"
              name="current_workaround"
              rows="2"
              class="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
              placeholder="e.g., I manually read both documents and make notes. Takes 2-3 hours."
              maxlength="500"
            ></textarea>
          </div>

          <!-- Error Message -->
          @if (error()) {
            <div class="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
              {{ error() }}
            </div>
          }

          <!-- Success Message -->
          @if (success()) {
            <div class="p-4 bg-green-50 border border-green-200 rounded-xl text-green-700 text-sm flex items-center gap-2">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
              </svg>
              Request submitted! We'll review it soon.
            </div>
          }

          <!-- Actions -->
          <div class="flex gap-3 pt-2">
            <button
              type="button"
              (click)="close.emit()"
              class="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              [disabled]="isSubmitting() || !isValid()"
              class="flex-1 px-4 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              @if (isSubmitting()) {
                <svg class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                </svg>
                Submitting...
              } @else {
                Submit Request
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  `
})
export class ToolRequestFormComponent {
  private readonly toolService = inject(ToolService);

  @Output() close = new EventEmitter<void>();
  @Output() submitted = new EventEmitter<void>();

  formData: CreateToolRequestInput = {
    request_text: '',
    use_case: '',
    frequency: undefined,
    current_workaround: ''
  };

  isSubmitting = signal(false);
  error = signal<string | null>(null);
  success = signal(false);

  isValid(): boolean {
    return this.formData.request_text.length >= 10;
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close.emit();
    }
  }

  onSubmit(): void {
    if (!this.isValid() || this.isSubmitting()) return;

    this.isSubmitting.set(true);
    this.error.set(null);

    // Clean up empty optional fields
    const input: CreateToolRequestInput = {
      request_text: this.formData.request_text.trim(),
      use_case: this.formData.use_case?.trim() || undefined,
      frequency: this.formData.frequency || undefined,
      current_workaround: this.formData.current_workaround?.trim() || undefined
    };

    this.toolService.createToolRequest(input).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.success.set(true);
        
        // Auto-close after success
        setTimeout(() => {
          this.submitted.emit();
          this.close.emit();
        }, 1500);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.error.set(err.error?.detail?.message || err.message || 'Failed to submit request');
      }
    });
  }
}
