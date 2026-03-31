/**
 * Workspace Knowledge Base View
 * Vertical-specific intelligent library.
 * Content will come from the backend — no hardcoded samples.
 */
import { Component, inject, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { BusinessService } from '@core/services/business.service';

@Component({
  selector: 'app-workspace-knowledge',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="p-6 lg:p-8 max-w-[1200px]">
      <div class="mb-6">
        <h1 class="text-2xl font-bold text-gray-900">{{ title() }}</h1>
        <p class="text-sm text-gray-500 mt-1">{{ subtitle() }}</p>
      </div>

      <!-- Search -->
      <div class="relative mb-8">
        <div class="absolute inset-0 bg-gradient-to-r from-purple-400/20 to-indigo-400/20 rounded-xl blur-sm"></div>
        <div class="relative flex items-center bg-white rounded-xl shadow-sm border border-purple-100/60 py-3.5 px-5 focus-within:ring-2 focus-within:ring-purple-400/40 focus-within:border-purple-300 transition-all">
          <svg class="w-5 h-5 text-purple-400 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
          <input type="text" class="w-full bg-transparent border-none text-gray-800 focus:outline-none placeholder-gray-400 text-sm ring-0" placeholder="Search your knowledge base...">
          <button class="ml-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm transition-colors flex-shrink-0">
            Search
          </button>
        </div>
      </div>

      <!-- Empty State — knowledge base builds as documents are uploaded -->
      <div class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-50 via-white to-indigo-50 border border-purple-200/60 p-10 text-center">
        <div class="absolute top-0 left-1/2 w-96 h-96 bg-purple-400/8 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"></div>
        <div class="relative z-10">
          <div class="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center mx-auto mb-5 shadow-lg shadow-purple-500/20">
            <svg class="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
            </svg>
          </div>
          <h3 class="font-bold text-gray-900 text-xl mb-3">Your Knowledge Base Grows With You</h3>
          <p class="text-sm text-gray-600 max-w-lg mx-auto mb-6 leading-relaxed">
            As you upload documents and use AI tools, your knowledge base automatically extracts and organizes learnings, templates, and precedents.
          </p>
          <a routerLink="/my/business/documents" class="inline-flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors">
            Upload Documents to Get Started
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/></svg>
          </a>
        </div>
      </div>
    </div>
  `
})
export class WorkspaceKnowledgeComponent {
  private readonly businessService = inject(BusinessService);

  readonly title = computed(() => {
    const domain = this.businessService.currentBusiness()?.domain;
    if (domain === 'legal') return 'Precedents & Templates';
    if (domain === 'ca') return 'Compliance Library';
    return 'Knowledge Base';
  });

  readonly subtitle = computed(() => {
    const domain = this.businessService.currentBusiness()?.domain;
    if (domain === 'legal') return 'Your intelligent library of precedents, templates, and case insights';
    if (domain === 'ca') return 'Compliance references, templates, and audit insights';
    return 'Your intelligent library of learnings and templates';
  });
}
