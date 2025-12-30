/**
 * Input Component
 * Modern form input with beautiful styling
 */

import { Component, Input, forwardRef, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-input',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => InputComponent), multi: true },
  ],
  template: `
    <div class="w-full">
      @if (label) {
        <label [for]="inputId" class="block text-sm font-semibold text-gray-700 mb-2">
          {{ label }}
          @if (required) { <span class="text-red-500">*</span> }
        </label>
      }
      
      <div class="relative group">
        @if (iconLeft) {
          <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <lucide-icon [name]="iconLeft" [size]="18" class="text-gray-400 group-focus-within:text-blue-500 transition-colors"></lucide-icon>
          </div>
        }
        
        <input
          [id]="inputId"
          [type]="type"
          [placeholder]="placeholder"
          [disabled]="disabled"
          [readonly]="readonly"
          [class]="inputClasses"
          [value]="value()"
          (input)="onInput($event)"
          (blur)="onTouched()"
        />
        
        @if (iconRight && !showClearButton) {
          <div class="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
            <lucide-icon [name]="iconRight" [size]="18" class="text-gray-400"></lucide-icon>
          </div>
        }
        
        @if (showClearButton && value()) {
          <button type="button" class="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600 transition-colors" (click)="clearValue()">
            <lucide-icon name="x" [size]="18"></lucide-icon>
          </button>
        }
      </div>
      
      @if (error) {
        <p class="mt-2 text-sm text-red-500 flex items-center gap-1">
          <lucide-icon name="alert-circle" [size]="14"></lucide-icon>
          {{ error }}
        </p>
      } @else if (hint) {
        <p class="mt-2 text-sm text-gray-500">{{ hint }}</p>
      }
    </div>
  `,
})
export class InputComponent implements ControlValueAccessor {
  @Input() label?: string;
  @Input() placeholder = '';
  @Input() type: 'text' | 'email' | 'password' | 'tel' | 'number' | 'url' = 'text';
  @Input() hint?: string;
  @Input() error?: string;
  @Input() iconLeft?: string;
  @Input() iconRight?: string;
  @Input() required = false;
  @Input() disabled = false;
  @Input() readonly = false;
  @Input() showClearButton = false;
  @Input() inputId = `input-${Math.random().toString(36).slice(2, 9)}`;
  
  readonly value = signal<string>('');
  
  private onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};
  
  get inputClasses(): string {
    const base = 'block w-full px-4 py-3.5 text-base bg-gray-50 border-2 rounded-xl placeholder-gray-400 transition-all duration-300 focus:bg-white focus:outline-none focus:ring-4';
    const errorStyles = this.error 
      ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' 
      : 'border-transparent focus:border-blue-500 focus:ring-blue-500/20';
    const leftPadding = this.iconLeft ? 'pl-12' : '';
    const rightPadding = this.iconRight || this.showClearButton ? 'pr-12' : '';
    const disabledStyles = this.disabled ? 'bg-gray-100 cursor-not-allowed opacity-60' : '';
    
    return `${base} ${errorStyles} ${leftPadding} ${rightPadding} ${disabledStyles}`.trim();
  }
  
  writeValue(value: string): void { this.value.set(value || ''); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.disabled = isDisabled; }
  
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
