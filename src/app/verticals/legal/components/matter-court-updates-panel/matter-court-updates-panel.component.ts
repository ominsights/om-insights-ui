/**
 * Court-update attention panel. It presents backend change signals without
 * converting them into legal urgency or hidden workflow truth.
 */
import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {
  Check,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  TriangleAlert,
} from 'lucide-angular';
import { LegalChangeSignal } from '../../models/legal-matter.model';
import { courtDateDeltaDays } from '../../utils/court-date-display.util';

@Component({
  selector: 'app-matter-court-updates-panel',
  standalone: true,
  imports: [NgClass, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({ Check, TriangleAlert }),
    },
  ],
  templateUrl: './matter-court-updates-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatterCourtUpdatesPanelComponent {
  readonly signals = input<LegalChangeSignal[]>([]);
  readonly hiddenCount = input(0);
  readonly saving = input(false);
  readonly reviewRequested = output<void>();

  label(changeSignal: LegalChangeSignal): string {
    const labels: Record<string, string> = {
      next_date_changed: 'Listed date changed',
      next_date_cleared: 'Listed date removed',
      status_changed: 'Case status changed',
      last_hearing_changed: 'Last hearing changed',
      bench_changed: 'Bench changed',
      new_order_records: 'New court order',
      new_order_pdf_available: 'Order PDF available',
      new_timeline_events: 'New hearing history',
      new_application_records: 'Applications updated',
      process_service_update: 'Process or service updated',
      registry_defect_update: 'Registry defects updated',
      cause_list_update: 'Cause list updated',
      notice_update: 'Notice updated',
      filed_document_update: 'Filed documents updated',
      connected_matter_update: 'Connected matters updated',
      lower_court_context_update: 'Lower court context updated',
      caveat_update: 'Caveat updated',
      criminal_context_update: 'Criminal case details updated',
      provider_analysis_update: 'Provider analysis updated',
    };
    return labels[changeSignal.change_kind] ?? this.titleCase(changeSignal.change_kind);
  }

  dotClass(changeSignal: LegalChangeSignal): string {
    const severity = String(changeSignal.severity || '').toLowerCase();
    if (severity === 'critical' || severity === 'high') {
      return 'bg-amber-600';
    }
    return 'bg-gray-400';
  }

  summary(changeSignal: LegalChangeSignal): string {
    if (changeSignal.change_kind === 'next_date_changed') {
      const dateValue = this.signalStringValue(changeSignal.new_value);
      return dateValue ? this.hearingDateChangeSummary(dateValue) : 'Listed date changed';
    }
    if (changeSignal.change_kind === 'next_date_cleared') {
      return 'Provider no longer reports a listed date';
    }
    if (changeSignal.change_kind === 'new_timeline_events') {
      const count = this.signalCountValue(changeSignal.new_value);
      return count ? this.countLabel(count, 'hearing row') : 'Hearing history updated';
    }
    if (changeSignal.change_kind === 'status_changed') {
      const status = this.signalStringValue(changeSignal.new_value);
      return status ? `Status: ${this.titleCase(status)}` : 'Case status changed';
    }
    if (changeSignal.change_kind === 'last_hearing_changed') {
      const dateValue = this.signalStringValue(changeSignal.new_value);
      return dateValue ? this.formatDate(dateValue) : 'Last completed hearing changed';
    }
    if (changeSignal.change_kind === 'bench_changed') {
      return 'Judge or bench changed';
    }
    if (changeSignal.change_kind === 'new_order_records') {
      const count = this.signalCountValue(changeSignal.new_value);
      return count ? this.countLabel(count, 'court order') : 'Court orders updated';
    }
    if (changeSignal.change_kind === 'new_order_pdf_available') {
      const count = this.signalCountValue(changeSignal.new_value);
      return count ? this.countLabel(count, 'order PDF') : 'Order PDF available';
    }
    if (this.isEvidenceChangeSignal(changeSignal.change_kind)) {
      const count = this.signalRecordCountValue(changeSignal.new_value);
      return count ? this.countLabel(count, 'record') : (changeSignal.description || 'Provider returned new legal context');
    }
    return changeSignal.description || changeSignal.title;
  }

  private hearingDateChangeSummary(dateValue: string): string {
    const formatted = this.formatDate(dateValue);
    const delta = courtDateDeltaDays(dateValue);
    if (delta === null) {
      return `Listed date: ${formatted}`;
    }
    if (delta < 0) {
      return `Listed date: ${formatted}. Already passed; verify latest listing.`;
    }
    if (delta === 0) {
      return `Listed today: ${formatted}`;
    }
    return `Next listed: ${formatted}`;
  }

  private countLabel(count: number, label: string): string {
    return `${count} ${label}${count === 1 ? '' : 's'}`;
  }

  private signalStringValue(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }

  private signalCountValue(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return value;
    }
    if (typeof value === 'string') {
      const parsed = Number.parseInt(value, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    }
    return null;
  }

  private signalRecordCountValue(value: unknown): number | null {
    const directCount = this.signalCountValue(value);
    if (directCount) {
      return directCount;
    }
    const record = this.asRecord(value);
    const records = this.asArray(record['records']);
    if (records.length) {
      return records.length;
    }
    for (const key of ['count', 'record_count', 'added_count']) {
      const count = this.signalCountValue(record[key]);
      if (count) {
        return count;
      }
    }
    return null;
  }

  private isEvidenceChangeSignal(changeKind: string): boolean {
    return [
      'new_application_records',
      'process_service_update',
      'registry_defect_update',
      'cause_list_update',
      'notice_update',
      'filed_document_update',
      'connected_matter_update',
      'lower_court_context_update',
      'caveat_update',
      'criminal_context_update',
      'provider_analysis_update',
    ].includes(changeKind);
  }

  private formatDate(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return '-';
    }
    const date = new Date(`${dateValue}T00:00:00`);
    if (Number.isNaN(date.getTime())) {
      return dateValue;
    }
    return date.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  private titleCase(value: string | null | undefined): string {
    return String(value || '')
      .replace(/[_-]+/g, ' ')
      .replace(/\w\S*/g, word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
  }

  private asRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  }

  private asArray(value: unknown): unknown[] {
    return Array.isArray(value) ? value : [];
  }
}
