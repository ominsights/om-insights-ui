import { Component, EventEmitter, Input, Output, signal, inject, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToolService } from '@core/services/tool.service';
import { BusinessService } from '@core/services/business.service';
import { Tool, CreateCustomToolInput, UpdateCustomToolInput } from '@core/models/tool.model';

/**
 * Domain-aware placeholder examples.
 * Keeps the form contextual to the user's business vertical
 * without hardcoding any single domain into the UI.
 */
interface DomainHints {
  toolName: string;
  shortDesc: string;
  fullDesc: string;
  tags: string;
  systemPrompt: string;
  instruction: string;
}

const DOMAIN_HINTS: Record<string, DomainHints> = {
  legal: {
    toolName: 'e.g. Case Law Analyzer',
    shortDesc: 'e.g. Analyze case law for relevant precedents',
    fullDesc: 'e.g. Analyzes uploaded case documents to identify relevant precedents, key arguments, judge observations, and applicable sections of law.',
    tags: 'case-law, precedent, litigation',
    systemPrompt: 'e.g. You are a senior litigation lawyer with 15 years of experience in Indian courts',
    instruction: 'e.g. Analyze the document for legal relevance. Identify key legal issues, relevant precedents, applicable sections of law, risk assessment, and recommended strategy. Present findings in a structured format.',
  },
  ca: {
    toolName: 'e.g. GST Compliance Checker',
    shortDesc: 'e.g. Check GST returns for errors and missed credits',
    fullDesc: 'e.g. Analyzes uploaded GST returns (GSTR-1, GSTR-3B) to identify filing errors, missed input tax credits, and reconciliation mismatches.',
    tags: 'gst, compliance, tax, returns',
    systemPrompt: 'e.g. You are a senior Chartered Accountant specializing in Indian GST law',
    instruction: 'e.g. Analyze the document for GST compliance issues. Check for filing errors, missed input tax credits, reconciliation mismatches, penalty risks, and provide recommended actions in a structured report.',
  },
  consulting: {
    toolName: 'e.g. Market Analysis Generator',
    shortDesc: 'e.g. Generate market analysis from research documents',
    fullDesc: 'e.g. Analyzes uploaded market research documents to extract competitive insights, market sizing, trend analysis, and strategic recommendations.',
    tags: 'market, analysis, strategy, competitive',
    systemPrompt: 'e.g. You are a senior management consultant with expertise in market strategy',
    instruction: 'e.g. Analyze the document for business insights. Extract market overview, competitive landscape, key trends, opportunities and risks, and provide strategic recommendations.',
  },
};

const DEFAULT_HINTS: DomainHints = {
  toolName: 'e.g. Document Analyzer',
  shortDesc: 'e.g. Analyze documents for key insights',
  fullDesc: 'e.g. Analyzes uploaded documents to extract key information, identify patterns, and provide actionable insights.',
  tags: 'analysis, documents, insights',
  systemPrompt: 'e.g. You are an expert analyst in your professional domain',
  instruction: 'e.g. Analyze the document and provide a structured summary with key findings, important details, potential issues, and recommended next steps.',
};

@Component({
  selector: 'app-create-tool-dialog',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './create-tool-dialog.component.html',
})
export class CreateToolDialogComponent {
  private readonly toolService = inject(ToolService);
  private readonly businessService = inject(BusinessService);

  @Input() isOpen = false;

  /** Domain-aware placeholder hints */
  readonly hints = computed<DomainHints>(() => {
    const domain = this.businessService.currentBusiness()?.domain;
    return (domain && DOMAIN_HINTS[domain]) || DEFAULT_HINTS;
  });

  private _toolToEdit: Tool | null = null;
  @Input() set toolToEdit(tool: Tool | null) {
    this._toolToEdit = tool;
    if (tool) {
      this.toolService.getCustomTool(tool.tool_id).subscribe({
        next: (details) => {
          // Extract the user's instruction from the stored prompt_template.
          // The template has the instruction followed by the auto-appended
          // "\n\nUser query: {query}\n\nDocument content:\n{document_text}" block.
          const rawTemplate = (details.implementation as any)?.prompt_template || '';
          const instruction = this.extractInstruction(rawTemplate);

          this.formData = {
            name: details.name,
            description: details.description,
            short_description: details.short_description,
            category: details.category,
            tags: details.tags || [],
            tool_instruction: instruction,
            system_prompt: (details.implementation as any)?.system_prompt || ''
          };
        },
        error: () => {
          this.errorMessage = "Failed to load tool details.";
        }
      });
    } else {
      this.resetForm();
    }
  }

  get toolToEdit(): Tool | null {
    return this._toolToEdit;
  }

  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<void>();

  isSaving = signal(false);
  errorMessage = '';
  formData: any = {};

  ngOnInit() {
    if (!this.toolToEdit) {
      this.resetForm();
    }
  }

  resetForm() {
    this.errorMessage = '';
    this.formData = {
      name: '',
      description: '',
      short_description: '',
      category: 'analysis',
      tags: [],
      tool_instruction: '',
      system_prompt: ''
    };
  }

  updateTags(tagsString: string) {
    this.formData.tags = tagsString.split(',').map((s: string) => s.trim()).filter(Boolean);
  }

  /**
   * Extract the user's plain-language instruction from a stored prompt_template.
   * Strips the auto-appended "{query}" and "{document_text}" boilerplate.
   */
  private extractInstruction(template: string): string {
    // Find where our auto-appended block starts
    const marker = 'User query: {query}';
    const idx = template.indexOf(marker);
    if (idx > 0) {
      return template.substring(0, idx).trim();
    }
    // Fallback: if the template doesn't have our marker (e.g. old format),
    // return the whole thing so the user can see and edit it
    return template.trim();
  }

  close() {
    this.isOpen = false;
    this.errorMessage = '';
    this.closed.emit();
  }

  save() {
    this.isSaving.set(true);
    this.errorMessage = '';

    // Build the prompt_template from the user's plain-language instruction.
    // The {query} and {document_text} placeholders are injected automatically
    // so the user never has to think about them.
    const instruction = this.formData.tool_instruction?.trim() || '';
    const promptTemplate = [
      instruction,
      '',
      'User query: {query}',
      '',
      'Document content:',
      '{document_text}',
    ].join('\n');

    const input: any = {
      ...this.formData,
      prompt_template: promptTemplate,
    };
    // Don't send the frontend-only field to the backend
    delete input.tool_instruction;

    const request$ = this.toolToEdit
      ? this.toolService.updateCustomTool(this.toolToEdit.tool_id, input as UpdateCustomToolInput)
      : this.toolService.createCustomTool(input as CreateCustomToolInput);

    request$.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.saved.emit();
        this.close();
      },
      error: (err: any) => {
        this.isSaving.set(false);
        let msg = 'An error occurred while saving the tool.';
        if (err.error?.detail) {
          msg = typeof err.error.detail === 'string' ? err.error.detail : (err.error.detail.message || JSON.stringify(err.error.detail));
        } else if (err.error?.message) {
          msg = err.error.message;
        }
        this.errorMessage = msg;
      }
    });
  }
}
