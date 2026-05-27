/**
 * Workspace Knowledge Base View
 * Full CRUD UI for managing platform-wide AI shaping content.
 */
import { Component, inject, computed, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIf, NgFor, NgClass, DatePipe, TitleCasePipe } from '@angular/common';
import { BusinessService } from '@core/services/business.service';
import { KnowledgeBaseService } from '@core/services/knowledge-base.service';
import { ToastService } from '@core/services/toast.service';
import { KBEntry, CreateKBEntryRequest, UpdateKBEntryRequest, StyleExtractionEntry } from '@core/models';
import { ConfirmDialogComponent } from '@shared/components/modals';

// --- Type Guidance Map ---
interface TypeGuidance {
  placeholder: string;
  helperText: string;
}

const TYPE_GUIDANCE: Record<string, TypeGuidance> = {
  policy: {
    placeholder: 'Write rules starting with action verbs:\n\nAlways use formal tone in client communications.\nNever include internal pricing in external documents.\nUse ISO date format (YYYY-MM-DD) in all reports.',
    helperText: 'Policies are hard rules the AI must follow. Start each rule with an action verb (Always, Never, Use, Avoid).'
  },
  style_guide: {
    placeholder: 'Describe your preferred tone, voice, and formatting:\n\nTone: Professional but approachable\nVoice: Active voice, second person\nFormatting: Use bullet points for lists, bold for key terms',
    helperText: 'Style guides shape how the AI writes. Describe tone, voice, and formatting preferences.'
  },
  terminology: {
    placeholder: 'List preferred terms with definitions:\n\nClient (not Customer) \u2014 The party receiving services\nEngagement Letter (not Contract) \u2014 The formal agreement document',
    helperText: 'Terminology entries teach the AI your preferred vocabulary. List each term with its definition.'
  },
  template_schema: {
    placeholder: 'Paste your document structure with [placeholder] fields:\n\n# [Document Title]\n\nDate: [Date]\nPrepared for: [Client Name]\n\n## Executive Summary\n[Summary of key findings]',
    helperText: 'Templates define document structure. Use [bracket] placeholders for variable fields.'
  },
  checklist: {
    placeholder: 'List verification items, one per line:\n\n- [ ] All parties correctly identified\n- [ ] Dates and deadlines verified\n- [ ] Financial figures cross-referenced',
    helperText: 'Checklists are criteria the AI uses for review tasks. List each item on its own line.'
  },
  exemplar: {
    placeholder: 'Paste a real example of excellent work that the AI should match in quality and style.',
    helperText: 'Exemplars are gold-standard examples. Paste a real document the AI should emulate.'
  },
  boilerplate: {
    placeholder: 'Paste standard clauses or text blocks for verbatim insertion:\n\nConfidentiality Notice:\nThis document contains confidential information...',
    helperText: 'Boilerplate is standard text the AI inserts verbatim. Paste exact clauses or disclaimers.'
  }
};

// UX-only authoring hint. Business Service/CE must never treat this score as persistence or retrieval truth.
export type QualityLevel = 'low' | 'medium' | 'high';

export function computeContentQuality(content: string, title: string, entryType: string): { level: QualityLevel; color: string; suggestion?: string } {
  const contentLen = (content || '').trim().length;
  const hasTitle = (title || '').trim().length > 0;

  if (!hasTitle || contentLen < 50) {
    return { level: 'low', color: 'red', suggestion: contentLen < 50 ? 'Add more detail to improve AI effectiveness' : 'Add a title for your entry' };
  }

  // Type-aware thresholds
  const highThreshold = ['template_schema', 'exemplar'].includes(entryType) ? 200 : 50;

  if (contentLen >= highThreshold) {
    const hasTypePattern = checkTypePattern(content, entryType);
    if (hasTypePattern || contentLen >= 200) {
      return { level: 'high', color: 'green' };
    }
  }

  if (contentLen >= 50) {
    return { level: 'medium', color: 'amber' };
  }

  return { level: 'low', color: 'red', suggestion: 'Add more detail to improve AI effectiveness' };
}

export function checkTypePattern(content: string, entryType: string): boolean {
  switch (entryType) {
    case 'template_schema': return /\[.+?\]/.test(content);
    case 'checklist': return /^[\s]*[-*\[]/m.test(content);
    case 'terminology': return /[\u2014:\-\u2192]/.test(content);
    default: return false;
  }
}


@Component({
  selector: 'app-workspace-knowledge',
  standalone: true,
  imports: [FormsModule, NgIf, NgFor, NgClass, DatePipe, TitleCasePipe, ConfirmDialogComponent],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">{{ title() }}</h1>
          <p class="text-sm sm:text-base text-gray-500 mt-1.5">{{ subtitle() }}</p>
        </div>
        <div *ngIf="!showEditor()" class="flex flex-col sm:flex-row w-full sm:w-auto shrink-0 gap-3 mt-2 sm:mt-0">
          <button (click)="toggleExtractStyle()"
                  class="inline-flex justify-center items-center gap-2 bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-700 px-5 py-2.5 rounded-xl text-sm font-semibold shadow-sm transition-all hover:-translate-y-0.5 w-full sm:w-auto">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>
            Extract from Document
          </button>
          <button (click)="openCreator()"
                  class="inline-flex justify-center items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold shadow-md shadow-indigo-500/20 transition-all hover:-translate-y-0.5 w-full sm:w-auto">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
            Add New Entry
          </button>
        </div>
      </div>

      <!-- Style Extraction Panel -->
      <div *ngIf="showExtractStyle()" class="bg-white rounded-2xl border border-indigo-200 shadow-sm overflow-hidden mb-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
        <div class="border-b border-indigo-100 bg-indigo-50/50 px-6 py-4 flex justify-between items-center">
          <div>
            <h2 class="text-lg font-semibold text-gray-800">Extract Style from Document</h2>
            <p class="text-sm text-gray-500 mt-0.5">Paste a document and we'll extract style rules, terminology, and patterns as KB entries.</p>
          </div>
          <button
            (click)="toggleExtractStyle()"
            class="text-gray-400 hover:text-gray-600 transition-colors"
            aria-label="Close style extraction panel">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <!-- Extraction Input -->
        <div *ngIf="!extractionResults().length" class="p-6 space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1.5">Document Text</label>
            <textarea [(ngModel)]="extractText" rows="10"
                      placeholder="Paste the full text of a document you're proud of. We'll analyze it and suggest KB entries for style, terminology, and patterns..."
                      class="w-full bg-gray-50 border border-gray-200 text-gray-900 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors font-mono text-sm resize-y"></textarea>
            <p class="text-xs text-gray-400 mt-1">Minimum 100 characters required for analysis.</p>
          </div>
          <div class="flex justify-end">
            <button (click)="runExtraction()" [disabled]="isExtracting() || (extractText || '').trim().length < 100"
                    class="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm shadow-indigo-500/20">
              <div *ngIf="isExtracting()" class="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              {{ isExtracting() ? 'Extracting...' : 'Extract Style Rules' }}
            </button>
          </div>
        </div>

        <!-- Extraction Results -->
        <div *ngIf="extractionResults().length" class="p-6 space-y-4">
          <div class="flex justify-between items-center mb-2">
            <p class="text-sm font-medium text-gray-700">{{ extractionResults().length }} suggested entries found. Edit and save the ones you want.</p>
            <button (click)="clearExtraction()" class="text-sm text-gray-500 hover:text-gray-700 transition-colors">Clear All</button>
          </div>
          <div *ngFor="let result of extractionResults(); let i = index" class="bg-gray-50 rounded-xl border border-gray-200 p-5 space-y-3">
            <div class="flex justify-between items-start">
              <span [ngClass]="getBadgeColor(result.entry_type)" class="px-2.5 py-1 text-xs font-semibold rounded-md border">
                {{ formatType(result.entry_type) }}
              </span>
              <button
                (click)="discardExtractionResult(i)"
                class="text-gray-400 hover:text-red-500 transition-colors"
                title="Discard"
                [attr.aria-label]="'Discard suggested entry ' + (result.title || formatType(result.entry_type))">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-500 mb-1">Title</label>
              <input type="text" [(ngModel)]="result.title"
                     class="w-full bg-white border border-gray-200 text-gray-900 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors">
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-500 mb-1">Content</label>
              <textarea [(ngModel)]="result.content" rows="4"
                        class="w-full bg-white border border-gray-200 text-gray-900 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors font-mono resize-y"></textarea>
            </div>
            <div class="flex justify-end">
              <button (click)="saveExtractionResult(result, i)"
                      class="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
                Save as KB Entry
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Loading State -->
      <div *ngIf="isLoading()" class="flex justify-center items-center py-20">
        <div class="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
      </div>

      <!-- Editor View -->
      <div *ngIf="showEditor() && !isLoading()" class="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">
        <div class="border-b border-gray-100 bg-gray-50/50 px-6 py-4 flex justify-between items-center">
          <h2 class="text-lg font-semibold text-gray-800">{{ editingEntry() ? 'Edit Knowledge Entry' : 'Create Knowledge Entry' }}</h2>
          <button
            (click)="closeEditor()"
            class="text-gray-400 hover:text-gray-600 transition-colors"
            aria-label="Close knowledge entry editor">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        
        <div class="p-6 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <!-- Main Form -->
          <div class="lg:col-span-2 space-y-6">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1.5">Title</label>
              <input type="text" [(ngModel)]="formTitle" placeholder="e.g. Standard NDA Clause" 
                     class="w-full bg-gray-50 border border-gray-200 text-gray-900 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors">
            </div>
            
            <div>
              <div class="flex justify-between items-center mb-1.5">
                <div class="flex items-center gap-2">
                  <label class="block text-sm font-medium text-gray-700">Content / Instructions (Markdown supported)</label>
                  <!-- Content Quality Indicator -->
                  <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium"
                        [ngClass]="{
                          'bg-red-50 text-red-700': contentQuality.color === 'red',
                          'bg-amber-50 text-amber-700': contentQuality.color === 'amber',
                          'bg-green-50 text-green-700': contentQuality.color === 'green'
                        }">
                    <span class="w-2 h-2 rounded-full"
                          [ngClass]="{
                            'bg-red-500': contentQuality.color === 'red',
                            'bg-amber-500': contentQuality.color === 'amber',
                            'bg-green-500': contentQuality.color === 'green'
                          }"></span>
                    {{ contentQuality.level | titlecase }}
                  </span>
                </div>
                <span class="text-xs text-gray-400">Aim for under 2000 chars</span>
              </div>
              <textarea [(ngModel)]="formContent" rows="12" [placeholder]="currentGuidance.placeholder"
                        class="w-full bg-gray-50 border border-gray-200 text-gray-900 rounded-xl px-4 py-3 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors font-mono text-sm resize-y"></textarea>
              <!-- Quality suggestion -->
              <p *ngIf="contentQuality.suggestion" class="text-xs text-red-500 mt-1">{{ contentQuality.suggestion }}</p>
            </div>
            
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1.5">Brief Description (Optional)</label>
              <input type="text" [(ngModel)]="formDescription" placeholder="What is this used for?" 
                     class="w-full bg-gray-50 border border-gray-200 text-gray-900 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors">
            </div>
          </div>
          
          <!-- Sidebar Settings -->
          <div class="space-y-6">
            <div class="bg-gray-50 rounded-xl p-5 border border-gray-100">
              <h3 class="text-sm font-semibold text-gray-900 mb-4">Settings</h3>
              
              <div class="space-y-5">
                <div>
                  <label class="block text-sm font-medium text-gray-700 mb-1.5">Entry Type</label>
                  <select [(ngModel)]="formType" class="w-full bg-white border border-gray-200 text-gray-900 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500">
                    <option value="template_schema">Template</option>
                    <option value="policy">Policy / Instructions</option>
                    <option value="style_guide">Style Guide</option>
                    <option value="checklist">Checklist</option>
                    <option value="exemplar">Exemplar / Example</option>
                    <option value="terminology">Terminology / Glossary</option>
                    <option value="boilerplate">Boilerplate / Standard Clause</option>
                  </select>
                  <!-- Type-specific helper text -->
                  <p class="text-xs text-indigo-600 mt-1.5">{{ currentGuidance.helperText }}</p>
                </div>
                
                <div class="flex items-center justify-between pt-2 border-t border-gray-200">
                  <div>
                    <label class="text-sm font-medium text-gray-900">Auto-Apply</label>
                    <p class="text-xs text-gray-500">Inject into AI context automatically</p>
                  </div>
                  <label class="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" [(ngModel)]="formAutoApply" class="sr-only peer">
                    <div class="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div class="border-t border-gray-100 bg-gray-50/50 px-6 py-4 flex justify-end gap-3">
          <button (click)="closeEditor()" class="px-5 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors">Cancel</button>
          <button (click)="saveEntry()" [disabled]="!isValid()" class="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm shadow-indigo-500/20">
            {{ isSaving() ? 'Saving...' : 'Save Entry' }}
          </button>
        </div>
      </div>


      <!-- List View -->
      <div *ngIf="!showEditor() && !isLoading()">
        
        <!-- Search & Filter Bar -->
        <div *ngIf="entries().length > 0" class="flex flex-col sm:flex-row justify-between gap-4 mb-6">
          <div class="relative flex-1 max-w-md">
            <svg class="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
            <input type="text" [(ngModel)]="searchQuery" (keyup.enter)="loadEntries()" class="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-sm text-sm" placeholder="Search knowledge base...">
          </div>
        </div>

        <!-- Grid -->
        <div *ngIf="entries().length > 0" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          <div *ngFor="let entry of entries()" class="group bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md hover:border-indigo-200/60 p-5 transition-all flex flex-col h-full animate-in fade-in duration-300">
            <div class="flex justify-between items-start mb-3">
              <div class="flex flex-col items-start gap-2">
                <span [ngClass]="getBadgeColor(entry.entry_type)" class="px-2.5 py-1 text-xs font-semibold rounded-md border">
                  {{ formatType(entry.entry_type) }}
                </span>
                <h3 class="font-bold text-gray-900 line-clamp-1 group-hover:text-indigo-700 transition-colors">{{ entry.title }}</h3>
              </div>
              <button (click)="toggleActive(entry)" 
                      [ngClass]="entry.is_active ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'"
                      class="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full border transition-all shrink-0" 
                      title="Click to toggle status">
                <span class="relative flex h-2 w-2">
                  <span *ngIf="entry.is_active" class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span class="relative inline-flex rounded-full h-2 w-2" [ngClass]="entry.is_active ? 'bg-emerald-500' : 'bg-gray-400'"></span>
                </span>
                {{ entry.is_active ? 'Active' : 'Inactive' }}
              </button>
            </div>
            
            <p class="text-sm text-gray-500 mb-4 line-clamp-2 min-h-[40px]">{{ entry.description || entry.content_preview }}</p>
            
            <div class="mt-auto pt-4 border-t border-gray-50 flex items-center justify-between">
              <div class="flex items-center gap-3 text-xs text-gray-400">
                <span class="flex items-center gap-1" title="Entry length">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                  {{ entryLengthLabel(entry) }}
                </span>
                <span class="flex items-center gap-1">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                  {{ entry.updated_at | date:'MMM d' }}
                </span>
              </div>
              
              <div class="flex items-center gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                <button (click)="editEntry(entry)" class="text-indigo-600 hover:text-indigo-800 text-sm font-medium px-2 py-1 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors" aria-label="Edit knowledge base entry">Edit</button>
                <button (click)="deleteEntry(entry)" class="text-red-500 hover:text-red-700 text-sm font-medium px-2 py-1 bg-red-50 hover:bg-red-100 rounded-md transition-colors" aria-label="Delete knowledge base entry">Delete</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Empty State -->
        <div *ngIf="entries().length === 0" class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-50/50 via-white to-purple-50/50 border border-indigo-100 p-12 text-center animate-in fade-in duration-500">
          <div class="w-20 h-20 rounded-2xl bg-white border border-indigo-100 flex items-center justify-center mx-auto mb-6 shadow-xl shadow-indigo-200/40">
            <svg class="w-10 h-10 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
            </svg>
          </div>
          <h3 class="font-bold text-gray-900 text-2xl mb-3 tracking-tight">Shape Your AI's Intelligence</h3>
          <p class="text-gray-500 max-w-lg mx-auto mb-8 leading-relaxed">
            Upload your templates, style guides, and reference materials. The AI will follow these when generating responses and drafting documents.
          </p>
          <button (click)="openCreator()" class="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-indigo-500/20 transition-all hover:scale-105">
            Create First Template
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
          </button>
        </div>
      </div>
    </div>

    @if (showDeleteEntryConfirm()) {
      <app-confirm-dialog
        [open]="true"
        title="Delete knowledge entry"
        [message]="deleteEntryConfirmMessage()"
        confirmText="Delete"
        tone="danger"
        (confirmed)="confirmDeleteEntry()"
        (canceled)="cancelDeleteEntry()"
      />
    }
  `
})

export class WorkspaceKnowledgeComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly toast = inject(ToastService);

  readonly title = computed(() => {
    return 'Knowledge Base';
  });

  readonly subtitle = computed(() => {
    return 'Manage the custom templates, style guides, and instructions that shape your AI across all queries and drafts.';
  });

  entries = signal<KBEntry[]>([]);
  isLoading = signal(true);
  isSaving = signal(false);
  
  showEditor = signal(false);
  editingEntry = signal<KBEntry | null>(null);

  searchQuery = '';

  // Form State
  formTitle = '';
  formContent = '';
  formDescription = '';
  formType = 'template_schema';
  formAutoApply = true;

  // Style Extraction State (Task 5)
  showExtractStyle = signal(false);
  extractText = '';
  isExtracting = signal(false);
  extractionResults = signal<StyleExtractionEntry[]>([]);
  readonly showDeleteEntryConfirm = signal(false);
  readonly pendingDeleteEntryId = signal('');
  readonly pendingDeleteEntryTitle = signal('');

  // Computed: Type-specific guidance (Task 4.1)
  get currentGuidance(): TypeGuidance {
    return TYPE_GUIDANCE[this.formType] || TYPE_GUIDANCE['template_schema'];
  }

  // Computed: Content quality indicator (Task 4.1)
  get contentQuality(): { level: QualityLevel; color: string; suggestion?: string } {
    return computeContentQuality(this.formContent, this.formTitle, this.formType);
  }

  ngOnInit() {
    this.loadEntries();
  }

  loadEntries() {
    this.isLoading.set(true);
    this.kbService.listEntries({ page_size: 50, search: this.searchQuery || undefined }).subscribe({
      next: (res) => {
        this.entries.set(res.items);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.toast.error('Failed to load knowledge base entries');
        this.isLoading.set(false);
        console.error(err);
      }
    });
  }

  openCreator() {
    this.editingEntry.set(null);
    this.formTitle = '';
    this.formContent = '';
    this.formDescription = '';
    this.formType = 'template_schema';
    this.formAutoApply = true;
    this.showEditor.set(true);
  }

  editEntry(entry: KBEntry) {
    this.isLoading.set(true);
    this.kbService.getEntry(entry.entry_id).subscribe({
      next: (fullEntry) => {
        this.editingEntry.set(fullEntry);
        this.formTitle = fullEntry.title;
        this.formContent = fullEntry.content || '';
        this.formDescription = fullEntry.description || '';
        this.formType = fullEntry.entry_type;
        this.formAutoApply = fullEntry.auto_apply;
        this.isLoading.set(false);
        this.showEditor.set(true);
      },
      error: () => {
        this.toast.error('Failed to fetch full entry details');
        this.isLoading.set(false);
      }
    });
  }

  closeEditor() {
    this.showEditor.set(false);
    this.editingEntry.set(null);
  }

  isValid(): boolean {
    return this.formTitle.trim().length > 0 && this.formContent.trim().length > 0;
  }

  saveEntry() {
    if (!this.isValid()) return;

    this.isSaving.set(true);

    if (this.editingEntry()) {
      const req: UpdateKBEntryRequest = {
        title: this.formTitle,
        description: this.formDescription,
        content: this.formContent,
        entry_type: this.formType,
        auto_apply: this.formAutoApply
      } as any;

      this.kbService.updateEntry(this.editingEntry()!.entry_id, req).subscribe({
        next: () => {
          this.toast.success('Knowledge base entry updated!');
          this.isSaving.set(false);
          this.closeEditor();
          this.loadEntries();
        },
        error: (err) => {
          this.toast.error(err.error?.detail || 'Failed to update entry');
          this.isSaving.set(false);
        }
      });
    } else {
      const req: CreateKBEntryRequest = {
        title: this.formTitle,
        description: this.formDescription,
        content: this.formContent,
        entry_type: this.formType,
        auto_apply: this.formAutoApply
      };

      this.kbService.createEntry(req).subscribe({
        next: () => {
          this.toast.success('Knowledge base entry created!');
          this.isSaving.set(false);
          this.closeEditor();
          this.loadEntries();
        },
        error: (err) => {
          this.toast.error(err.error?.detail || 'Failed to create entry');
          this.isSaving.set(false);
        }
      });
    }
  }

  deleteEntry(entry: KBEntry) {
    this.pendingDeleteEntryId.set(entry.entry_id);
    this.pendingDeleteEntryTitle.set(entry.title);
    this.showDeleteEntryConfirm.set(true);
  }

  cancelDeleteEntry(): void {
    this.showDeleteEntryConfirm.set(false);
    this.pendingDeleteEntryId.set('');
    this.pendingDeleteEntryTitle.set('');
  }

  confirmDeleteEntry(): void {
    const entryId = this.pendingDeleteEntryId();
    if (!entryId) {
      this.showDeleteEntryConfirm.set(false);
      return;
    }

    this.kbService.deleteEntry(entryId).subscribe({
      next: () => {
        this.showDeleteEntryConfirm.set(false);
        this.toast.success('Entry deleted');
        this.loadEntries();
      },
      error: () => {
        this.showDeleteEntryConfirm.set(false);
        this.toast.error('Failed to delete entry');
      },
    });
    this.pendingDeleteEntryId.set('');
    this.pendingDeleteEntryTitle.set('');
  }

  deleteEntryConfirmMessage(): string {
    return `Delete "${this.pendingDeleteEntryTitle()}"? This action cannot be undone.`;
  }

  toggleActive(entry: KBEntry) {
    this.kbService.toggleEntry(entry.entry_id).subscribe({
      next: (updated) => {
        const msg = updated.is_active ? 'Entry activated' : 'Entry deactivated';
        this.toast.success(msg);
        this.loadEntries();
      },
      error: () => this.toast.error('Failed to toggle entry')
    });
  }

  // --- Style Extraction Methods (Task 5) ---

  toggleExtractStyle() {
    this.showExtractStyle.update(v => !v);
    if (!this.showExtractStyle()) {
      this.clearExtraction();
    }
  }

  runExtraction() {
    const text = (this.extractText || '').trim();
    if (text.length < 100) return;

    this.isExtracting.set(true);
    this.kbService.extractStyle({ document_text: text }).subscribe({
      next: (result) => {
        this.extractionResults.set(result.entries.map(e => ({ ...e })));
        this.isExtracting.set(false);
        if (!result.entries.length) {
          this.toast.info('No style rules could be extracted from this document. Try a longer or more structured document.');
        }
      },
      error: (err) => {
        this.isExtracting.set(false);
        const status = err.status;
        if (status === 400) {
          this.toast.error(err.error?.detail || 'Document text is too short for extraction.');
        } else if (status === 502) {
          this.toast.error('Style extraction failed. Try again or write the entry manually.');
        } else {
          this.toast.error('Could not reach the server. Check your connection.');
        }
      }
    });
  }

  discardExtractionResult(index: number) {
    this.extractionResults.update(results => results.filter((_, i) => i !== index));
  }

  saveExtractionResult(result: StyleExtractionEntry, index: number) {
    const req: CreateKBEntryRequest = {
      entry_type: result.entry_type,
      title: result.title,
      content: result.content,
    };

    this.kbService.createEntry(req).subscribe({
      next: () => {
        this.toast.success(`"${result.title}" saved as KB entry!`);
        this.discardExtractionResult(index);
        this.loadEntries();
      },
      error: (err) => {
        this.toast.error(err.error?.detail || 'Failed to save extracted entry');
      }
    });
  }

  clearExtraction() {
    this.extractText = '';
    this.extractionResults.set([]);
    this.isExtracting.set(false);
  }

  formatType(type: string): string {
    const map: Record<string, string> = {
      policy: 'Policy',
      style_guide: 'Style Guide',
      template_schema: 'Template',
      template: 'Template',
      checklist: 'Checklist',
      exemplar: 'Exemplar',
      terminology: 'Terminology',
      boilerplate: 'Boilerplate',
      instructions: 'Instructions',
      preferences: 'Preferences',
    };
    return map[type] || type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  entryLengthLabel(entry: KBEntry): string {
    const tokenCount = entry.token_count || 0;
    if (tokenCount >= 600) {
      return 'Detailed note';
    }
    if (tokenCount >= 150) {
      return 'Medium note';
    }
    return 'Short note';
  }

  getBadgeColor(type: string): string {
    const colorMap: Record<string, string> = {
      policy: 'bg-red-50 text-red-700 border-red-200',
      style_guide: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      template_schema: 'bg-blue-50 text-blue-700 border-blue-200',
      template: 'bg-blue-50 text-blue-700 border-blue-200',
      checklist: 'bg-amber-50 text-amber-800 border-amber-200',
      exemplar: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      terminology: 'bg-purple-50 text-purple-700 border-purple-200',
      boilerplate: 'bg-gray-50 text-gray-700 border-gray-200',
      instructions: 'bg-rose-50 text-rose-700 border-rose-200',
      preferences: 'bg-amber-50 text-amber-800 border-amber-200',
    };
    return colorMap[type] || 'bg-gray-50 text-gray-700 border-gray-200';
  }
}
