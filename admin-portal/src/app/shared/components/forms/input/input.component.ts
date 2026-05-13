/**
 * Input Component
 * Modern form input with beautiful styling
 */

import { Component, input, forwardRef, signal, computed, ChangeDetectionStrategy } from '@angular/core';

import { ControlValueAccessor, NG_VALUE_ACCESSOR, FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-input',
  standalone: true,
  imports: [FormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => InputComponent), multi: true },
  ],
  template: `
    <div class="w-full">
      @if (label()) {
        <label [for]="inputId()" class="block text-sm font-semibold text-gray-700 mb-2">
          {{ label() }}
          @if (required()) { <span class="text-red-500">*</span> }
        </label>
      }
      
      <div class="relative group">
        @if (iconLeft()) {
          <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <lucide-icon [name]="iconLeft()!" [size]="18" class="text-gray-400 group-focus-within:text-blue-500 transition-colors"></lucide-icon>
          </div>
        }
        
        <input
          [id]="inputId()"
          [type]="type()"
          [placeholder]="placeholder()"
          [disabled]="isDisabled()"
          [readonly]="inputReadonly()"
          [class]="inputClasses()"
          [value]="value()"
          (input)="onInput($event)"
          (blur)="onTouched()"
        />
        
        @if (iconRight() && !showClearButton()) {
          <div class="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
            <lucide-icon [name]="iconRight()!" [size]="18" class="text-gray-400"></lucide-icon>
          </div>
        }
        
        @if (showClearButton() && value()) {
          <button
            type="button"
            class="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
            (click)="clearValue()"
            [attr.aria-label]="label() ? ('Clear ' + label()) : 'Clear input'">
            <lucide-icon name="x" [size]="18"></lucide-icon>
          </button>
        }
      </div>
      
      @if (error()) {
        <p class="mt-2 text-sm text-red-500 flex items-center gap-1">
          <lucide-icon name="alert-circle" [size]="14"></lucide-icon>
          {{ error() }}
        </p>
      } @else if (hint()) {
        <p class="mt-2 text-sm text-gray-500">{{ hint() }}</p>
      }
    </div>
  `,
})
export class InputComponent implements ControlValueAccessor {
  readonly label = input<string>();
  readonly placeholder = input('');
  readonly type = input<'text' | 'email' | 'password' | 'tel' | 'number' | 'url'>('text');
  readonly hint = input<string>();
  readonly error = input<string>();
  readonly iconLeft = input<string>();
  readonly iconRight = input<string>();
  readonly required = input(false);
  readonly inputDisabled = input(false);
  readonly inputReadonly = input(false);
  readonly showClearButton = input(false);
  readonly inputId = input(`input-${Math.random().toString(36).slice(2, 9)}`);
  
  readonly value = signal<string>('');
  
  // Track disabled state from CVA separately
  private readonly _cvaDisabled = signal(false);
  readonly isDisabled = computed(() => this.inputDisabled() || this._cvaDisabled());
  
  private onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};
  
  readonly inputClasses = computed(() => {
    const base = 'block w-full px-4 py-3.5 text-base bg-gray-50 border-2 rounded-xl placeholder-gray-400 transition-all duration-300 focus:bg-white focus:outline-none focus:ring-4';
    const errorStyles = this.error() 
      ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' 
      : 'border-transparent focus:border-blue-500 focus:ring-blue-500/20';
    const leftPadding = this.iconLeft() ? 'pl-12' : '';
    const rightPadding = this.iconRight() || this.showClearButton() ? 'pr-12' : '';
    const disabledStyles = this.isDisabled() ? 'bg-gray-100 cursor-not-allowed opacity-60' : '';
    
    return `${base} ${errorStyles} ${leftPadding} ${rightPadding} ${disabledStyles}`.trim();
  });
  
  writeValue(value: string): void { this.value.set(value || ''); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this._cvaDisabled.set(isDisabled); }
  
  onInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.value.set(target.value);
    this.onChange(target.value);
  }
  
  clearValue(): void {
    this.value.set('');
    this.onChange('');
  }
}
