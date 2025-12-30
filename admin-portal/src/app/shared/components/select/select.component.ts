/**
 * Select Component
 * Modern dropdown select with beautiful styling
 */

import { Component, Input, forwardRef, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
}

@Component({
  selector: 'app-select',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectComponent), multi: true },
  ],
  template: `
    <div class="w-full">
      @if (label) {
        <label [for]="selectId" class="block text-sm font-semibold text-gray-700 mb-2">
          {{ label }}
          @if (required) { <span class="text-red-500">*</span> }
        </label>
      }
      
      <div class="relative group">
        <select
          [id]="selectId"
          [disabled]="disabled"
          [class]="selectClasses"
          [value]="value()"
          (change)="onSelect($event)"
          (blur)="onTouched()"
        >
          @if (placeholder) {
            <option value="" disabled [selected]="!value()">{{ placeholder }}</option>
          }
          @for (option of options; track option.value) {
            <option [value]="option.value" [disabled]="option.disabled">{{ option.label }}</option>
          }
        </select>
        
        <div class="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
          <lucide-icon name="chevron-down" [size]="18" class="text-gray-400 group-focus-within:text-blue-500 transition-colors"></lucide-icon>
        </div>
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
export class SelectComponent implements ControlValueAccessor {
  @Input() label?: string;
  @Input() placeholder?: string;
  @Input() options: SelectOption[] = [];
  @Input() hint?: string;
  @Input() error?: string;
  @Input() required = false;
  @Input() disabled = false;
  @Input() selectId = `select-${Math.random().toString(36).slice(2, 9)}`;
  
  readonly value = signal<string>('');
  
  private onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};
  
  get selectClasses(): string {
    const base = 'block w-full px-4 py-3.5 text-base bg-gray-50 border-2 rounded-xl appearance-none pr-12 cursor-pointer transition-all duration-300 focus:bg-white focus:outline-none focus:ring-4';
    const errorStyles = this.error 
      ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' 
      : 'border-transparent focus:border-blue-500 focus:ring-blue-500/20';
    const disabledStyles = this.disabled ? 'bg-gray-100 cursor-not-allowed opacity-60' : '';
    
    return `${base} ${errorStyles} ${disabledStyles}`.trim();
  }
  
  writeValue(value: string): void { this.value.set(value || ''); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.disabled = isDisabled; }
  
  onSelect(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.value.set(target.value);
    this.onChange(target.value);
  }
}
