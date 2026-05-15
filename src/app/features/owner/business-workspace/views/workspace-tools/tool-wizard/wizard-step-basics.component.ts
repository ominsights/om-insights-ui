/**
 * Basics step for the custom-tool wizard. It captures the user-facing name,
 * description, category, and starter metadata before behavior and review steps.
 */
import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';

@Component({
  selector: 'app-wizard-step-basics',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './wizard-step-basics.component.html',
})
export class WizardStepBasicsComponent {
  @Input({ required: true }) formGroup!: FormGroup;
  @Input() categories: string[] = [];

  get nameLength(): number {
    return this.formGroup.get('name')?.value?.length || 0;
  }

  get shortDescLength(): number {
    return this.formGroup.get('short_description')?.value?.length || 0;
  }

  get descLength(): number {
    return this.formGroup.get('description')?.value?.length || 0;
  }
}
