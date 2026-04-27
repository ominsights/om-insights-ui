import {
  Component, Input, Output, EventEmitter,
  signal, computed, inject, OnChanges, SimpleChanges, DestroyRef
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule, FormBuilder, FormGroup,
  FormArray, FormControl, Validators
} from '@angular/forms';
import { merge } from 'rxjs';
import { ToolService } from '@core/services/tool.service';
import { Tool, CreateCustomToolInput, UpdateCustomToolInput } from '@core/models/tool.model';
import { WizardStepBasicsComponent } from './wizard-step-basics.component';
import { WizardStepBehaviorComponent } from './wizard-step-behavior.component';
import { WizardStepSelectionComponent } from './wizard-step-selection.component';
import { WizardStepReviewComponent } from './wizard-step-review.component';

@Component({
  selector: 'app-tool-wizard',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    WizardStepBasicsComponent,
    WizardStepBehaviorComponent,
    WizardStepSelectionComponent,
    WizardStepReviewComponent,
  ],
  templateUrl: './tool-wizard.component.html',
  styleUrls: ['./tool-wizard.component.scss'],
})
export class ToolWizardComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly toolService = inject(ToolService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() isOpen = false;
  @Input() toolToEdit: Tool | null = null;

  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<void>();

  currentStep = signal(0);
  isEditMode = signal(false);
  isSaving = signal(false);
  errorMessage = signal('');
  categories = signal<string[]>([]);
  private readonly formStateVersion = signal(0);

  readonly steps = [
    { label: 'Basics', formGroupName: 'basics' },
    { label: 'Behavior', formGroupName: 'behavior' },
    { label: 'Selection', formGroupName: 'selection' },
    { label: 'Review', formGroupName: null },
  ];

  toolForm: FormGroup = this.fb.group({
    basics: this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(80)]],
      short_description: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(60)]],
      description: ['', [Validators.required, Validators.minLength(20), Validators.maxLength(500)]],
      category: ['', Validators.required],
      tags: [''],
      icon: [''],
    }),
    behavior: this.fb.group({
      user_instruction: ['', [Validators.required, Validators.minLength(20)]],
      use_document_context: [true],
      system_prompt: [''],
      output_format_hint: ['auto'],
      success_criteria: [''],
    }),
    selection: this.fb.group({
      selection_hint: [''],
      usage_examples: this.fb.array([new FormControl('')]),
      similar_tools_note: [''],
    }),
  });

  get basicsGroup(): FormGroup {
    return this.toolForm.get('basics') as FormGroup;
  }

  get behaviorGroup(): FormGroup {
    return this.toolForm.get('behavior') as FormGroup;
  }

  get selectionGroup(): FormGroup {
    return this.toolForm.get('selection') as FormGroup;
  }

  get usageExamplesArray(): FormArray {
    return this.selectionGroup.get('usage_examples') as FormArray;
  }

  selectionQuality = computed(() => {
    this.formStateVersion();
    const s = this.selectionGroup;
    const filled = [
      !!s?.get('selection_hint')?.value?.trim(),
      (s?.get('usage_examples') as FormArray)?.controls.filter(c => c.value?.trim()).length >= 2,
      !!s?.get('similar_tools_note')?.value?.trim(),
    ].filter(Boolean).length;
    return filled <= 1 ? 'Low' : filled === 2 ? 'Medium' : 'High';
  });

  canAdvance = computed(() => {
    this.formStateVersion();
    const step = this.currentStep();
    const groupName = this.steps[step]?.formGroupName;
    if (!groupName) return true; // Review step
    const group = this.toolForm.get(groupName);
    return group ? group.valid : true;
  });

  constructor() {
    merge(this.toolForm.statusChanges, this.toolForm.valueChanges)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.formStateVersion.update(v => v + 1);
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isOpen'] && this.isOpen) {
      this.fetchCategories();
    }

    if (changes['toolToEdit'] && this.toolToEdit) {
      this.populateFormForEdit(this.toolToEdit);
    } else if (changes['toolToEdit'] && !this.toolToEdit) {
      this.isEditMode.set(false);
    }
  }

  private fetchCategories(): void {
    this.toolService.getToolCategories().subscribe({
      next: (cats) => this.categories.set(cats),
      error: () => {
        // Fallback categories if API fails
        this.categories.set(['search', 'analysis', 'generation', 'lookup', 'info']);
      },
    });
  }

  private populateFormForEdit(tool: Tool): void {
    this.isEditMode.set(true);
    this.toolService.getCustomTool(tool.tool_id).subscribe({
      next: (details: any) => {
        // Extract user_instruction from stored data
        const userInstruction = details.user_instruction ||
          this.extractInstruction((details.implementation as any)?.prompt_template || '');

        this.basicsGroup.patchValue({
          name: details.name || '',
          short_description: details.short_description || '',
          description: details.description || '',
          category: details.category || '',
          tags: (details.tags || []).join(', '),
          icon: details.icon || '',
        });

        this.behaviorGroup.patchValue({
          user_instruction: userInstruction,
          use_document_context: details.use_document_context ?? true,
          system_prompt: details.system_prompt || (details.implementation as any)?.system_prompt || '',
          output_format_hint: details.output_format_hint || 'auto',
          success_criteria: details.success_criteria || '',
        });

        // Populate usage examples
        const examples: string[] = (details as any).usage_examples || [];
        this.usageExamplesArray.clear();
        if (examples.length > 0) {
          examples.forEach(ex => this.usageExamplesArray.push(new FormControl(ex)));
        } else {
          this.usageExamplesArray.push(new FormControl(''));
        }

        this.selectionGroup.patchValue({
          selection_hint: details.selection_hint || '',
          similar_tools_note: details.similar_tools_note || '',
        });
      },
      error: () => {
        this.errorMessage.set('Failed to load tool details.');
      },
    });
  }

  private extractInstruction(template: string): string {
    const marker = 'User query: {query}';
    const idx = template.indexOf(marker);
    if (idx > 0) return template.substring(0, idx).trim();
    return template.trim();
  }

  nextStep(): void {
    if (this.canAdvance() && this.currentStep() < this.steps.length - 1) {
      this.markCurrentStepTouched();
      this.currentStep.update(s => s + 1);
    } else {
      this.markCurrentStepTouched();
    }
  }

  prevStep(): void {
    if (this.currentStep() > 0) {
      this.currentStep.update(s => s - 1);
    }
  }

  goToStep(index: number): void {
    // Allow going back to any previous step, or forward only if current is valid
    if (index < this.currentStep() || this.canAdvance()) {
      this.currentStep.set(index);
    }
  }

  private markCurrentStepTouched(): void {
    const groupName = this.steps[this.currentStep()]?.formGroupName;
    if (groupName) {
      const group = this.toolForm.get(groupName) as FormGroup;
      if (group) {
        Object.values(group.controls).forEach(c => c.markAsTouched());
      }
    }
  }

  onSubmit(): void {
    this.isSaving.set(true);
    this.errorMessage.set('');

    const basics = this.basicsGroup.value;
    const behavior = this.behaviorGroup.value;
    const selection = this.selectionGroup.value;

    const tags = basics.tags
      ? basics.tags.split(',').map((t: string) => t.trim()).filter(Boolean).slice(0, 10)
      : [];

    const usageExamples = (selection.usage_examples || []).filter((e: string) => e?.trim());

    const payload: CreateCustomToolInput = {
      name: basics.name,
      description: basics.description,
      short_description: basics.short_description,
      category: basics.category,
      tags,
      icon: basics.icon || undefined,
      user_instruction: behavior.user_instruction,
      use_document_context: behavior.use_document_context ?? true,
      system_prompt: behavior.system_prompt || undefined,
      output_format_hint: behavior.output_format_hint || 'auto',
      success_criteria: behavior.success_criteria || undefined,
      selection_hint: selection.selection_hint || undefined,
      usage_examples: usageExamples.length > 0 ? usageExamples : undefined,
      similar_tools_note: selection.similar_tools_note || undefined,
    } as any;

    const request$ = this.isEditMode() && this.toolToEdit
      ? this.toolService.updateCustomTool(this.toolToEdit.tool_id, payload as UpdateCustomToolInput)
      : this.toolService.createCustomTool(payload);

    request$.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.saved.emit();
        this.onClose();
      },
      error: (err: any) => {
        this.isSaving.set(false);
        let msg = 'An error occurred while saving the tool.';
        if (err.error?.detail) {
          msg = typeof err.error.detail === 'string'
            ? err.error.detail
            : (err.error.detail.message || JSON.stringify(err.error.detail));
        } else if (err.error?.message) {
          msg = err.error.message;
        }
        this.errorMessage.set(msg);
      },
    });
  }

  onClose(): void {
    this.toolForm.reset({
      basics: { name: '', short_description: '', description: '', category: '', tags: '', icon: '' },
      behavior: { user_instruction: '', use_document_context: true, system_prompt: '', output_format_hint: 'auto', success_criteria: '' },
      selection: { selection_hint: '', similar_tools_note: '' },
    });
    // Reset usage examples to a single empty control
    this.usageExamplesArray.clear();
    this.usageExamplesArray.push(new FormControl(''));
    this.currentStep.set(0);
    this.errorMessage.set('');
    this.isEditMode.set(false);
    this.closed.emit();
  }
}
