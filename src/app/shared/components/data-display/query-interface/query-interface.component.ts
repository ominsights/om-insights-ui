/**
 * Query Interface Component
 * AI-powered query interface for business owners
 * 
 * Features:
 * - Natural language query input
 * - Tool selection chips
 * - Response display with sources
 * - Query history
 * 
 * Design: Simple, conversational UI for non-tech-savvy SMB owners
 */

import { Component, input, inject, signal, computed, OnInit } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { QueryService, QueryHistoryItem } from '@core/services/query.service';
import { ToolService } from '@core/services/tool.service';
import { SourceRef, Tool, getToolCategoryIcon } from '@core/models/tool.model';

@Component({
  selector: 'app-query-interface',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <!-- Header -->
      <div class="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-purple-50">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center">
            <svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"/>
            </svg>
          </div>
          <div>
            <h3 class="font-bold text-gray-900">Ask Your AI Assistant</h3>
            <p class="text-sm text-gray-600">Query your business data using natural language</p>
          </div>
        </div>
      </div>

      <!-- Query Input -->
      <div class="p-6">
        <form (ngSubmit)="onSubmit()" class="space-y-4">
          <!-- Input Field -->
          <div class="relative">
            <textarea
              [(ngModel)]="queryText"
              name="query"
              rows="2"
              class="w-full px-4 py-3 pr-12 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
              aria-label="Ask business question"
              placeholder="Ask anything about your business... e.g., 'What are my best selling items?' or 'Show me today's orders'"
              [disabled]="isQuerying()"
            ></textarea>
            <button
              type="submit"
              [disabled]="!queryText.trim() || isQuerying()"
              class="absolute right-3 bottom-3 p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              [attr.aria-label]="isQuerying() ? 'Cancel query' : 'Send query'"
            >
              @if (isQuerying()) {
                <svg class="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                </svg>
              } @else {
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/>
                </svg>
              }
            </button>
          </div>

          <!-- Tool Chips (if tools loaded) -->
          @if (availableTools().length > 0) {
            <div class="flex flex-wrap gap-2">
              <span class="text-xs text-gray-500 mr-1 self-center">Tools:</span>
              @for (tool of availableTools().slice(0, 5); track tool.tool_id) {
                <button
                  type="button"
                  (click)="toggleTool(tool.slug)"
                  class="px-3 py-1.5 text-xs rounded-full border transition-colors"
                  [class]="selectedTools().includes(tool.slug) 
                    ? 'bg-blue-100 border-blue-300 text-blue-700' 
                    : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'"
                >
                  {{ getToolCategoryIcon(tool.category) }} {{ tool.name }}
                </button>
              }
              @if (availableTools().length > 5) {
                <span class="text-xs text-gray-400 self-center">+{{ availableTools().length - 5 }} more</span>
              }
            </div>
          }
        </form>

        <!-- Response Area -->
        @if (currentResponse()) {
          <div class="mt-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <div class="flex items-start gap-3">
              <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center flex-shrink-0">
                <svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/>
                </svg>
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-gray-800 whitespace-pre-wrap">{{ currentResponse() }}</p>
                
                @if (currentToolsUsed().length > 0) {
                  <div class="mt-3 flex items-center gap-2 text-xs text-gray-500">
                    <span>Used:</span>
                    @for (tool of currentToolsUsed(); track tool) {
                      <span class="px-2 py-0.5 bg-gray-200 rounded">{{ tool }}</span>
                    }
                  </div>
                }

                @if (currentSources().length > 0) {
                  <div class="mt-3 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    <span>Sources:</span>
                    @for (source of currentSources().slice(0, 4); track source.tool + source.label + (source.locator || '')) {
                      <span class="px-2 py-0.5 bg-white rounded border border-gray-200 text-gray-600">
                        {{ formatSourceLabel(source) }}
                      </span>
                    }
                    @if (currentSources().length > 4) {
                      <span class="text-gray-400">+{{ currentSources().length - 4 }} more</span>
                    }
                  </div>
                }
              </div>
            </div>
          </div>
        }

        <!-- Error -->
        @if (error()) {
          <div class="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
            {{ error() }}
          </div>
        }

        <!-- Recent Queries -->
        @if (recentQueries().length > 0 && !currentResponse()) {
          <div class="mt-6">
            <h4 class="text-sm font-medium text-gray-700 mb-3">Recent Queries</h4>
            <div class="space-y-2">
              @for (item of recentQueries(); track item.id) {
                <button
                  (click)="rerunQuery(item)"
                  class="w-full text-left p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors group"
                >
                  <p class="text-sm text-gray-800 truncate">{{ item.query }}</p>
                  <p class="text-xs text-gray-500 mt-1 truncate">{{ item.response }}</p>
                </button>
              }
            </div>
          </div>
        }
      </div>
    </div>
  `
})
export class QueryInterfaceComponent implements OnInit {
  private readonly queryService = inject(QueryService);
  private readonly toolService = inject(ToolService);

  readonly businessId = input.required<string>();

  queryText = '';
  
  isQuerying = this.queryService.isQuerying;
  
  currentResponse = signal<string | null>(null);
  currentToolsUsed = signal<string[]>([]);
  currentSources = signal<SourceRef[]>([]);
  error = signal<string | null>(null);
  selectedTools = signal<string[]>([]);

  availableTools = computed(() => this.toolService.getAvailableTools());
  recentQueries = computed(() => this.queryService.getRecentQueries(3));

  getToolCategoryIcon = getToolCategoryIcon;

  ngOnInit(): void {
    // Load tools if not already loaded
    if (this.toolService.tools().length === 0) {
      this.toolService.getToolCatalog().subscribe();
    }
  }

  toggleTool(slug: string): void {
    this.selectedTools.update(tools => {
      if (tools.includes(slug)) {
        return tools.filter(t => t !== slug);
      }
      return [...tools, slug];
    });
  }

  onSubmit(): void {
    if (!this.queryText.trim() || this.isQuerying()) return;

    const submittedQuery = this.queryText.trim();
    this.error.set(null);
    this.currentResponse.set(null);
    this.currentSources.set([]);

    const selectedTools = this.selectedTools().length > 0 ? this.selectedTools() : undefined;

    this.queryService.executeQuery(this.businessId(), submittedQuery, { selected_tools: selectedTools }).subscribe({
      next: (response) => {
        const normalized = this.queryService.normalizeResponse(response, {
          query: submittedQuery,
          selectedTools
        });
        if (normalized) {
          this.currentResponse.set(normalized.response);
          this.currentToolsUsed.set(normalized.toolsUsed);
          this.currentSources.set(normalized.sources);
          this.queryText = '';
        } else {
          this.error.set(response.error || 'Query failed. Please try again.');
        }
      },
      error: (err) => {
        this.error.set(this.queryService.normalizeError(err).message);
      }
    });
  }

  rerunQuery(item: QueryHistoryItem): void {
    this.selectedTools.set(item.selected_tools || []);
    this.queryText = item.query;
    this.onSubmit();
  }

  formatSourceLabel(source: SourceRef): string {
    return source.locator ? `${source.label} • ${source.locator}` : source.label;
  }
}
