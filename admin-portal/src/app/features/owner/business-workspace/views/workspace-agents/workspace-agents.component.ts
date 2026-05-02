/**
 * Workspace Agents View — Coming Soon
 */
import { Component } from '@angular/core';

@Component({
  selector: 'app-workspace-agents',
  standalone: true,
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div class="mb-6">
        <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">AI Agents</h1>
        <p class="text-sm text-gray-500 mt-1">Automated agents that proactively work on your behalf</p>
      </div>

      <div class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-50 via-white to-fuchsia-50 border border-violet-200/60 p-10 text-center">
        <div class="absolute bottom-0 left-0 w-80 h-80 bg-violet-400/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4"></div>
        <div class="relative z-10">
          <div class="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center mx-auto mb-5 shadow-lg shadow-violet-500/20">
            <svg class="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
            </svg>
          </div>
          <span class="inline-block px-3 py-1 rounded-full bg-violet-100 text-violet-700 text-xs font-bold uppercase tracking-wider mb-4">Coming Soon</span>
          <h3 class="font-bold text-gray-900 text-xl mb-3">Your AI Team, Always On</h3>
          <p class="text-sm text-gray-600 max-w-md mx-auto mb-8 leading-relaxed">
            AI Agents will proactively monitor deadlines, flag compliance issues, generate reports, and handle routine tasks — so you can focus on what matters.
          </p>
          <div class="flex flex-wrap justify-center gap-2">
            <span class="px-3.5 py-2 bg-white border border-violet-200 rounded-xl text-xs font-semibold text-violet-700 shadow-sm">⏰ Deadline Monitoring</span>
            <span class="px-3.5 py-2 bg-white border border-violet-200 rounded-xl text-xs font-semibold text-violet-700 shadow-sm">🛡️ Compliance Alerts</span>
            <span class="px-3.5 py-2 bg-white border border-violet-200 rounded-xl text-xs font-semibold text-violet-700 shadow-sm">📊 Auto-Reporting</span>
            <span class="px-3.5 py-2 bg-white border border-violet-200 rounded-xl text-xs font-semibold text-violet-700 shadow-sm">📄 Document Triage</span>
          </div>
        </div>
      </div>
    </div>
  `
})
export class WorkspaceAgentsComponent {}
