/**
 * Responsive overlay primitive for modal/sheet experiences. It owns backdrop,
 * Escape handling, focus containment, mobile drag affordance, and projection slots.
 */
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { FocusTrapDirective } from './focus-trap.directive';

export type ResponsiveOverlayMode = 'modal' | 'sheet' | 'auto';
export type ResponsiveOverlayCloseReason = 'close-button' | 'backdrop' | 'escape';

export interface ResponsiveOverlayCloseEvent {
  reason: ResponsiveOverlayCloseReason;
}

@Component({
  selector: 'app-responsive-overlay',
  standalone: true,
  imports: [FocusTrapDirective],
  templateUrl: './responsive-overlay.component.html',
})
export class ResponsiveOverlayComponent {
  @Input() open = false;
  @Input() mode: ResponsiveOverlayMode = 'auto';
  @Input() labelledBy?: string;
  @Input() panelClass = '';
  @Input() closeLabel = 'Close';

  @Output() closed = new EventEmitter<ResponsiveOverlayCloseEvent>();

  get shellClass(): string {
    const base = 'fixed z-[80] flex pointer-events-none';
    if (this.mode === 'modal') {
      return `${base} inset-0 items-center justify-center p-4 sm:p-6`;
    }
    if (this.mode === 'sheet') {
      return `${base} inset-x-0 bottom-0 items-end justify-center`;
    }
    return `${base} inset-x-0 bottom-0 items-end justify-center md:inset-0 md:items-center md:p-6`;
  }

  get panelClasses(): string {
    const modeClasses = this.mode === 'modal'
      ? 'rounded-2xl max-h-[90vh]'
      : this.mode === 'sheet'
        ? 'rounded-t-2xl max-h-[90vh]'
        : 'rounded-t-2xl md:rounded-2xl max-h-[90vh]';

    return [
      'pointer-events-auto w-full bg-white shadow-2xl flex flex-col min-h-0 overflow-hidden outline-none',
      modeClasses,
      'pb-[env(safe-area-inset-bottom)] md:pb-0',
      this.panelClass || 'md:max-w-lg',
    ].join(' ');
  }

  requestClose(reason: ResponsiveOverlayCloseReason): void {
    this.closed.emit({ reason });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) {
      this.requestClose('escape');
    }
  }
}
