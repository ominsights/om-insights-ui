/**
 * Workspace Workflows View — Coming Soon
 */
import { Component } from '@angular/core';

@Component({
  selector: 'app-workspace-workflows',
  standalone: true,
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div class="mb-6">
        <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">Workflows</h1>
        <p class="text-sm text-gray-500 mt-1">Automate repetitive tasks with AI-powered workflows</p>
      </div>

      <div class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-sky-50 via-white to-cyan-50 border border-sky-200/60 p-10 text-center">
        <div class="absolute top-0 right-0 w-72 h-72 bg-sky-400/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4"></div>
        <div class="relative z-10">
          <div class="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-500 flex items-center justify-center mx-auto mb-5 shadow-lg shadow-sky-500/20">
            <svg class="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 3v12 M18 9a3 3 0 100-6 3 3 0 000 6z M6 21a3 3 0 100-6 3 3 0 000 6z M18 9a9 9 0 01-9 9"/>
            </svg>
          </div>
          <span class="inline-block px-3 py-1 rounded-full bg-sky-100 text-sky-700 text-xs font-bold uppercase tracking-wider mb-4">Coming Soon</span>
          <h3 class="font-bold text-gray-900 text-xl mb-3">Automate Your Workflows</h3>
          <p class="text-sm text-gray-600 max-w-md mx-auto mb-8 leading-relaxed">
            Build multi-step workflows that handle document intake, client onboarding, compliance checks, and reporting — all powered by AI.
          </p>
          <div class="flex flex-wrap justify-center gap-2">
            <span class="px-3.5 py-2 bg-white border border-sky-200 rounded-xl text-xs font-semibold text-sky-700 shadow-sm">📋 Document Review Pipeline</span>
            <span class="px-3.5 py-2 bg-white border border-sky-200 rounded-xl text-xs font-semibold text-sky-700 shadow-sm">👤 Client Onboarding</span>
            <span class="px-3.5 py-2 bg-white border border-sky-200 rounded-xl text-xs font-semibold text-sky-700 shadow-sm">✅ Compliance Check</span>
          </div>
        </div>
      </div>
    </div>
  `
})
export class WorkspaceWorkflowsComponent {}
