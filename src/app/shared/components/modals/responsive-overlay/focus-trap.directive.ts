/**
 * Focus-trap directive used by responsive overlays and modals to keep keyboard
 * navigation inside the active dialog until it closes.
 */
import { AfterViewInit, Directive, ElementRef, HostListener, Input, OnChanges, OnDestroy, SimpleChanges, inject } from '@angular/core';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

@Directive({
  selector: '[appFocusTrap]',
  standalone: true,
})
export class FocusTrapDirective implements AfterViewInit, OnChanges, OnDestroy {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private previouslyFocused: HTMLElement | null = null;

  @Input() appFocusTrap = false;

  ngAfterViewInit(): void {
    if (this.appFocusTrap) {
      this.activate();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['appFocusTrap']) return;
    if (this.appFocusTrap) {
      this.activate();
    } else {
      this.restoreFocus();
    }
  }

  ngOnDestroy(): void {
    this.restoreFocus();
  }

  @HostListener('keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (!this.appFocusTrap || event.key !== 'Tab') return;

    const focusable = this.getFocusableElements();
    if (focusable.length === 0) {
      event.preventDefault();
      this.elementRef.nativeElement.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private activate(): void {
    this.previouslyFocused ??= document.activeElement instanceof HTMLElement ? document.activeElement : null;

    queueMicrotask(() => {
      const first = this.getFocusableElements()[0] ?? this.elementRef.nativeElement;
      first.focus();
    });
  }

  private restoreFocus(): void {
    if (this.previouslyFocused?.isConnected) {
      this.previouslyFocused.focus();
    }
    this.previouslyFocused = null;
  }

  private getFocusableElements(): HTMLElement[] {
    return Array.from(this.elementRef.nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
      .filter((element) => element.offsetParent !== null || element === document.activeElement);
  }
}

