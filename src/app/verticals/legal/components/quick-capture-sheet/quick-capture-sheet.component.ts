import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ResponsiveOverlayComponent } from '@shared/components/modals';
import { legalCourtTodayIso } from '../../utils/court-date-display.util';
import { newLegalClientRequestId } from '../../utils/legal-client-request-id.util';
import type { LogLegalHearingOutcomePayload } from '../../models/legal-matter.model';

@Component({
  selector: 'app-quick-capture-sheet',
  standalone: true,
  imports: [FormsModule, ResponsiveOverlayComponent],
  templateUrl: './quick-capture-sheet.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickCaptureSheetComponent {
  readonly matterTitle = input.required<string>();
  readonly open = input(false);
  readonly saving = input(false);
  readonly closed = output<void>();
  readonly saved = output<LogLegalHearingOutcomePayload>();

  readonly hearingDate = signal(legalCourtTodayIso());
  readonly clientRequestId = signal(newLegalClientRequestId());
  readonly outcome = signal('');
  readonly nextDate = signal('');
  readonly directions = signal('');
  readonly presets = ['Adjourned', 'Arguments', 'Order passed', 'Final hearing', 'Ex-parte', 'Other'];

  readonly canSave = computed(() => Boolean(this.hearingDate() && this.outcome().trim() && !this.saving()));

  usePreset(preset: string): void {
    this.outcome.set(preset);
  }

  submit(): void {
    if (!this.canSave()) {
      return;
    }
    this.saved.emit({
      client_request_id: this.clientRequestId(),
      hearing_date: this.hearingDate(),
      outcome: this.outcome().trim(),
      next_date: this.nextDate().trim() || null,
      directions: this.directionLines(),
      document_ids: [],
    });
  }

  reset(): void {
    this.hearingDate.set(legalCourtTodayIso());
    this.clientRequestId.set(newLegalClientRequestId());
    this.outcome.set('');
    this.nextDate.set('');
    this.directions.set('');
  }

  private directionLines(): string[] {
    return this.directions()
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .slice(0, 10);
  }
}
