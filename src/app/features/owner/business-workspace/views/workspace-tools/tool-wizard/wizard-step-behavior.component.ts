/**
 * Behavior step for the custom-tool wizard. It captures instructions, inputs,
 * output expectations, and safety hints before backend validation.
 */
import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';

@Component({
  selector: 'app-wizard-step-behavior',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './wizard-step-behavior.component.html',
})
export class WizardStepBehaviorComponent {
  @Input({ required: true }) formGroup!: FormGroup;

  readonly formatOptions = [
    { value: 'auto', label: 'Auto (let the AI decide)' },
    { value: 'structured_report', label: 'Structured Report' },
    { value: 'bullet_points', label: 'Bullet Points' },
    { value: 'table', label: 'Table' },
    { value: 'narrative', label: 'Narrative' },
  ];

  get instructionLength(): number {
    return this.formGroup.get('user_instruction')?.value?.length || 0;
  }

  get successCriteriaLength(): number {
    return this.formGroup.get('success_criteria')?.value?.length || 0;
  }
}
