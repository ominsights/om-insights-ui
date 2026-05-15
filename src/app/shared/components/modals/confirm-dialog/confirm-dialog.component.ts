/**
 * Accessible confirmation dialog primitive for destructive or important actions.
 * Callers provide copy and receive confirm/cancel events without native confirm().
 */
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { ResponsiveOverlayComponent } from '../responsive-overlay/responsive-overlay.component';

type ConfirmTone = 'default' | 'danger';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [ResponsiveOverlayComponent],
  templateUrl: './confirm-dialog.component.html',
  styleUrls: ['./confirm-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialogComponent {
  readonly open = input(true);
  readonly title = input('Please confirm');
  readonly message = input('');
  readonly confirmText = input('Confirm');
  readonly cancelText = input('Cancel');
  readonly tone = input<ConfirmTone>('default');

  readonly confirmed = output<void>();
  readonly canceled = output<void>();

  readonly isDanger = computed(() => this.tone() === 'danger');

  onConfirm(): void {
    this.confirmed.emit();
  }

  onCancel(): void {
    this.canceled.emit();
  }
}
