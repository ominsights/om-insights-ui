/**
 * Workspace Tool Requests View
 * Submit and track tool requests.
 */

import { Component, inject, signal } from '@angular/core';
import { ToolRequestFormComponent } from '@shared/components/modals/tool-request-form/tool-request-form.component';

@Component({
  selector: 'app-workspace-tool-requests',
  standalone: true,
  imports: [ToolRequestFormComponent],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">Tool Requests</h1>
          <p class="text-sm text-gray-500 mt-1">Request new AI tools for your workflows</p>
        </div>
        <button (click)="showForm.set(true)" class="btn-primary btn-md w-full sm:w-auto">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
          Request a Tool
        </button>
      </div>

      <div class="text-center py-16 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50">
        <div class="w-16 h-16 rounded-full bg-white shadow-sm flex items-center justify-center mx-auto mb-4">
          <svg class="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z M12 7v6 M9 10h6"/>
          </svg>
        </div>
        <h3 class="font-bold text-gray-900 mb-2">No tool requests yet</h3>
        <p class="text-sm text-gray-500 max-w-md mx-auto mb-4">
          Tell us what tools would help your workflows. We build the most requested ones first.
        </p>
        <button (click)="showForm.set(true)" class="btn-primary btn-sm">Submit a Request</button>
      </div>
    </div>

    @if (showForm()) {
      <app-tool-request-form
        (close)="showForm.set(false)"
        (submitted)="onSubmitted()"
      />
    }
  `
})
export class WorkspaceToolRequestsComponent {
  showForm = signal(false);

  onSubmitted(): void {
    this.showForm.set(false);
  }
}
