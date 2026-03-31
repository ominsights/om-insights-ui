import { Component, EventEmitter, Input, Output, signal, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToolService } from '@core/services/tool.service';
import { Tool, CreateCustomToolInput, UpdateCustomToolInput } from '@core/models/tool.model';

@Component({
  selector: 'app-create-tool-dialog',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './create-tool-dialog.component.html',
})
export class CreateToolDialogComponent {
  private readonly toolService = inject(ToolService);

  @Input() isOpen = false;

  private _toolToEdit: Tool | null = null;
  @Input() set toolToEdit(tool: Tool | null) {
    this._toolToEdit = tool;
    if (tool) {
      this.toolService.getCustomTool(tool.tool_id).subscribe({
        next: (details) => {
          this.formData = {
            name: details.name,
            description: details.description,
            short_description: details.short_description,
            category: details.category,
            tags: details.tags || [],
            prompt_template: (details.implementation as any)?.prompt_template || '',
            system_prompt: (details.implementation as any)?.system_prompt || '',
            selection_hint: details.selection_hint || ''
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
      prompt_template: 'You are an expert AI assistant.\n\nUser query: {query}\n\nDocument text:\n{document_text}\n\nBased on the document context, please answer the query.',
      system_prompt: '',
      selection_hint: ''
    };
  }

  updateTags(tagsString: string) {
    this.formData.tags = tagsString.split(',').map((s: string) => s.trim()).filter(Boolean);
  }

  close() {
    this.isOpen = false;
    this.errorMessage = '';
    this.closed.emit();
  }

  save() {
    this.isSaving.set(true);
    this.errorMessage = '';

    const input = { ...this.formData };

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
