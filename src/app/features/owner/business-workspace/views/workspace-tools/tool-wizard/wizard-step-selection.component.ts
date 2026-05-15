/**
 * Tool-template selection step for the custom-tool wizard. It lets the owner choose
 * a starting pattern while Business Service remains the source for validation.
 */
import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormArray, FormControl, Validators } from '@angular/forms';

@Component({
  selector: 'app-wizard-step-selection',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './wizard-step-selection.component.html',
})
export class WizardStepSelectionComponent {
  @Input({ required: true }) formGroup!: FormGroup;
  @Input() selectionQuality: string = 'Low';

  get usageExamples(): FormArray {
    return this.formGroup.get('usage_examples') as FormArray;
  }

  addExample(): void {
    if (this.usageExamples.length < 5) {
      this.usageExamples.push(new FormControl('', Validators.required));
    }
  }

  removeExample(index: number): void {
    if (this.usageExamples.length > 2) {
      this.usageExamples.removeAt(index);
    }
  }

  get qualityBadgeClass(): string {
    switch (this.selectionQuality) {
      case 'High': return 'bg-emerald-100 text-emerald-800';
      case 'Medium': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-600';
    }
  }

  get filledExamplesCount(): number {
    return this.usageExamples.controls.filter(c => c.value?.trim()).length;
  }
}
