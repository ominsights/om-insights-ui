/**
 * Shared responsive table/card-list renderer. It keeps dense desktop tables and
 * mobile-friendly row cards behind one typed display component.
 */
import { Component, Input } from '@angular/core';

export type ResponsiveTableMobileMode = 'card' | 'scroll' | 'summary-list';

export interface ResponsiveTableColumn<T = Record<string, unknown>> {
  key: string;
  label: string;
  value: (row: T) => string | number | null | undefined;
  mobileVisible?: boolean;
  cellClass?: string;
}

@Component({
  selector: 'app-responsive-table',
  standalone: true,
  templateUrl: './responsive-table.component.html',
})
export class ResponsiveTableComponent<T = Record<string, unknown>> {
  @Input({ required: true }) columns: ResponsiveTableColumn<T>[] = [];
  @Input({ required: true }) rows: T[] = [];
  @Input() mobileMode: ResponsiveTableMobileMode = 'card';
  @Input() emptyLabel = 'No rows to display';

  visibleMobileColumns(): ResponsiveTableColumn<T>[] {
    return this.columns.filter((column) => column.mobileVisible !== false);
  }

  cellValue(row: T, column: ResponsiveTableColumn<T>): string {
    const value = column.value(row);
    return value === null || value === undefined || value === '' ? '-' : String(value);
  }
}

