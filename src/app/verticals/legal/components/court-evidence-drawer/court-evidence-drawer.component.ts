/**
 * Lawyer-facing source inspection for checked court material. This component
 * deliberately shows readable source facts and hides raw provider payloads,
 * hashes, snapshot ids, and other technical debug data from normal UI.
 */
import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  X,
} from 'lucide-angular';
import { LegalMatter, LegalMatterSourceSnapshot } from '../../models/legal-matter.model';
import { legalTrustStateLabel } from '../../presentation';

interface SourceSnapshotSummary {
  title: string;
  courtLine: string;
  partiesLine: string;
  snapshotKind: string;
  cnrNumber: string;
  caseNumber: string;
  filingDate: string;
  nextDate: string;
  limitationDate: string;
  timelineCount: number;
  orderCount: number;
  obligationCount: number;
  changeSignalCount: number;
  trustState: string;
}

@Component({
  selector: 'app-court-evidence-drawer',
  standalone: true,
  imports: [NgClass, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({ X }),
    },
  ],
  templateUrl: './court-evidence-drawer.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourtEvidenceDrawerComponent {
  readonly snapshot = input<LegalMatterSourceSnapshot | null>(null);
  readonly matter = input<LegalMatter | null>(null);
  readonly loading = input(false);
  readonly closed = output<void>();

  readonly summary = computed(() => {
    const snapshot = this.snapshot();
    return snapshot ? this.sourceSnapshotSummary(snapshot) : null;
  });

  close(): void {
    this.closed.emit();
  }

  formatDate(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return '-';
    }
    try {
      return new Date(`${dateValue}T00:00:00`).toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateValue;
    }
  }

  formatDateTime(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return '-';
    }
    const normalized = /([zZ]|[+-]\d{2}:?\d{2})$/.test(dateValue) ? dateValue : `${dateValue}Z`;
    const parsed = new Date(normalized);
    if (Number.isNaN(parsed.getTime())) {
      return dateValue;
    }
    return parsed.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  trustStateLabel(trustState: string | null | undefined): string {
    return legalTrustStateLabel(trustState);
  }

  trustStateClass(trustState: string | null | undefined): string {
    const normalized = String(trustState || '').toLowerCase();
    if (normalized === 'cannot_determine' || normalized === 'conflicting_sources') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    return 'bg-slate-50 text-slate-700 border-slate-200';
  }

  private sourceSnapshotSummary(snapshot: LegalMatterSourceSnapshot): SourceSnapshotSummary {
    const summary = snapshot.display_summary ?? {};
    const petitioners = summary.petitioners ?? [];
    const respondents = summary.respondents ?? [];
    const courtName = this.asString(summary.court_name) || 'Court not available';
    const status = this.asString(summary.case_status);

    return {
      title: this.asString(summary.title) || this.matter()?.title || 'Imported matter',
      courtLine: [courtName, status].filter(Boolean).join(' · '),
      partiesLine: this.asString(summary.parties_line)
        || [petitioners[0], respondents[0]].filter(Boolean).join(' vs ')
        || '-',
      snapshotKind: snapshot.source_check_label || 'Court source check',
      cnrNumber: this.asString(summary.cnr_number) || '-',
      caseNumber: this.asString(summary.case_number) || '-',
      filingDate: this.asString(summary.filing_date) || '',
      nextDate: this.asString(summary.next_date) || '',
      limitationDate: this.asString(summary.limitation_date) || '',
      timelineCount: Number(summary.timeline_count ?? 0),
      orderCount: Number(summary.order_count ?? 0),
      obligationCount: Number(summary.obligation_count ?? 0),
      changeSignalCount: Number(summary.change_signal_count ?? 0),
      trustState: this.asString(summary.trust_state) || 'source_checked',
    };
  }

  private asString(value: unknown): string {
    return String(value ?? '').trim();
  }
}
