/**
 * Tool Catalog Component
 * Displays available tools for the business
 * 
 * Features:
 * - Grid of tool cards
 * - Category filtering
 * - Tier badges (free/pro/enterprise)
 * - Locked tool indicators
 * 
 * Design: Visual, card-based layout for easy scanning
 */

import { Component, EventEmitter, Output, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToolService } from '../../../core/services/tool.service';
import { 
  Tool, 
  ToolCategory, 
  getToolCategoryIcon, 
  getToolCategoryLabel,
  getTierBadgeClass 
} from '../../../core/models/tool.model';

@Component({
  selector: 'app-tool-catalog',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <!-- Header -->
      <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h3 class="font-bold text-gray-900">Your Tools</h3>
          <p class="text-sm text-gray-500 mt-0.5">
            {{ availableCount() }} available · {{ lockedCount() }} locked
          </p>
        </div>
        
        <!-- Category Filter -->
        <div class="flex gap-2">
          @for (cat of categories; track cat.id) {
            <button
              (click)="filterByCategory(cat.id)"
              class="px-3 py-1.5 text-xs rounded-full border transition-colors"
              [class]="selectedCategory() === cat.id 
                ? 'bg-blue-100 border-blue-300 text-blue-700' 
                : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'"
            >
              {{ cat.icon }} {{ cat.label }}
            </button>
          }
        </div>
      </div>

      <!-- Loading State -->
      @if (isLoading()) {
        <div class="p-12 text-center">
          <div class="w-10 h-10 mx-auto mb-3 rounded-full bg-blue-100 flex items-center justify-center">
            <svg class="w-5 h-5 text-blue-600 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
            </svg>
          </div>
          <p class="text-gray-500">Loading tools...</p>
        </div>
      }

      <!-- Tools Grid -->
      @else if (filteredTools().length > 0) {
        <div class="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          @for (tool of filteredTools(); track tool.tool_id) {
            <div 
              class="p-4 rounded-xl border transition-all cursor-pointer group"
              [class]="tool.available 
                ? 'border-gray-200 hover:border-blue-300 hover:shadow-md' 
                : 'border-gray-100 bg-gray-50 opacity-75'"
              (click)="onToolClick(tool)"
            >
              <!-- Tool Header -->
              <div class="flex items-start justify-between mb-3">
                <div class="flex items-center gap-2">
                  <span class="text-2xl">{{ getToolIcon(tool) }}</span>
                  <div>
                    <h4 class="font-medium text-gray-900 group-hover:text-blue-600 transition-colors">
                      {{ tool.name }}
                    </h4>
                    <span class="text-xs text-gray-500">{{ getToolCategoryLabel(tool.category) }}</span>
                  </div>
                </div>
                
                <!-- Tier Badge -->
                <span 
                  class="px-2 py-0.5 text-xs font-medium rounded-full"
                  [class]="getTierBadgeClass(tool.tier)"
                >
                  {{ tool.tier | titlecase }}
                </span>
              </div>

              <!-- Description -->
              <p class="text-sm text-gray-600 line-clamp-2">{{ tool.short_description }}</p>

              <!-- Tags -->
              @if (tool.tags.length > 0) {
                <div class="mt-3 flex flex-wrap gap-1">
                  @for (tag of tool.tags.slice(0, 3); track tag) {
                    <span class="px-2 py-0.5 text-xs bg-gray-100 text-gray-600 rounded">{{ tag }}</span>
                  }
                </div>
              }

              <!-- Locked Indicator -->
              @if (!tool.available) {
                <div class="mt-3 flex items-center gap-1 text-xs text-gray-500">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
                  </svg>
                  Upgrade to {{ tool.tier }} to unlock
                </div>
              }

              <!-- Featured Badge -->
              @if (tool.is_featured && tool.available) {
                <div class="mt-3 flex items-center gap-1 text-xs text-yellow-600">
                  <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                  </svg>
                  Featured
                </div>
              }
            </div>
          }
        </div>
      }

      <!-- Empty State -->
      @else {
        <div class="p-12 text-center">
          <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
            <svg class="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"/>
            </svg>
          </div>
          <h4 class="font-medium text-gray-900 mb-1">No tools found</h4>
          <p class="text-sm text-gray-500">Try a different category filter</p>
        </div>
      }

      <!-- Request Tool Link -->
      <div class="px-6 py-4 border-t border-gray-100 bg-gray-50">
        <button
          (click)="requestTool.emit()"
          class="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
          </svg>
          Missing a tool? Request one
        </button>
      </div>
    </div>
  `
})
export class ToolCatalogComponent implements OnInit {
  private readonly toolService = inject(ToolService);

  @Output() toolSelected = new EventEmitter<Tool>();
  @Output() requestTool = new EventEmitter<void>();

  isLoading = this.toolService.isLoading;
  
  selectedCategory = signal<ToolCategory | 'all'>('all');
  
  categories = [
    { id: 'all' as const, icon: '🔧', label: 'All' },
    { id: 'search' as ToolCategory, icon: '🔍', label: 'Search' },
    { id: 'info' as ToolCategory, icon: 'ℹ️', label: 'Info' },
    { id: 'analysis' as ToolCategory, icon: '📊', label: 'Analysis' },
  ];

  filteredTools = signal<Tool[]>([]);
  availableCount = signal(0);
  lockedCount = signal(0);

  getToolCategoryLabel = getToolCategoryLabel;
  getTierBadgeClass = getTierBadgeClass;

  ngOnInit(): void {
    this.loadTools();
  }

  loadTools(): void {
    this.toolService.getToolCatalog().subscribe({
      next: (response) => {
        this.availableCount.set(response.total_available);
        this.lockedCount.set(response.total_locked);
        this.applyFilter();
      },
      error: (err) => {
        console.error('Failed to load tools:', err);
      }
    });
  }

  filterByCategory(category: ToolCategory | 'all'): void {
    this.selectedCategory.set(category);
    this.applyFilter();
  }

  private applyFilter(): void {
    const tools = this.toolService.tools();
    const category = this.selectedCategory();
    
    if (category === 'all') {
      this.filteredTools.set(tools);
    } else {
      this.filteredTools.set(tools.filter(t => t.category === category));
    }
  }

  getToolIcon(tool: Tool): string {
    // Use tool's icon if available, otherwise use category icon
    if (tool.icon) {
      // Map common icon names to emojis
      const iconMap: Record<string, string> = {
        'building': '🏢',
        'help-circle': '❓',
        'file-text': '📄',
        'tag': '🏷️',
        'utensils': '🍽️',
        'wifi': '📶',
        'stethoscope': '🩺',
        'shopping-bag': '🛍️',
        'chart': '📊',
        'tool': '🔧'
      };
      return iconMap[tool.icon] || getToolCategoryIcon(tool.category as ToolCategory);
    }
    return getToolCategoryIcon(tool.category as ToolCategory);
  }

  onToolClick(tool: Tool): void {
    this.toolSelected.emit(tool);
  }
}
