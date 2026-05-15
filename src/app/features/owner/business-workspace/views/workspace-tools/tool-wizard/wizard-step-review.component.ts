/**
 * Final review step for the custom-tool wizard. It previews the draft configuration
 * before Business Service validation/publish APIs receive the payload.
 */
import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-wizard-step-review',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './wizard-step-review.component.html',
})
export class WizardStepReviewComponent {
  @Input() formData: any = {};
  @Input() selectionQuality: string = 'Low';
  @Input() isEditMode: boolean = false;
  @Input() isSaving: boolean = false;
  @Input() isReadyToPublish: boolean = false;
  @Input() errorMessage: string = '';

  @Output() submit = new EventEmitter<void>();
  @Output() goToStep = new EventEmitter<number>();

  readonly formatLabels: Record<string, string> = {
    auto: 'Auto (let the AI decide)',
    structured_report: 'Structured Report',
    bullet_points: 'Bullet Points',
    table: 'Table',
    narrative: 'Narrative',
  };

  get filledExamples(): string[] {
    return (this.formData?.selection?.usage_examples || []).filter((e: string) => e?.trim());
  }

  getFormatLabel(value: string): string {
    return this.formatLabels[value] || value;
  }
}
