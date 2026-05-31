/**
 * Hearing-preparation display panel for matter detail. The parent owns the
 * workflow calls; this component owns cautious rendering of the already-built
 * preparation packet and never decides legal readiness by itself.
 */
import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {
  Check,
  ChevronDown,
  Copy,
  ListChecks,
  LoaderCircle,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  Printer,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-angular';
import { LegalReadinessPacket, LegalReadinessSection, LegalReadinessSource } from '../../models/legal-matter.model';
import { PreparationBrief } from '../../models/legal-matter-detail-view.model';
import {
  isReadableReadinessAuditItem,
  readinessAuditItemRows,
  readinessAuditItemTitle,
  readinessSourceProviderLabel,
  readinessSourceTypeLabel,
  ReadinessDisplayOptions,
} from '../../presentation';

@Component({
  selector: 'app-matter-preparation-panel',
  standalone: true,
  imports: [LucideAngularModule, NgClass],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({
        Check,
        ChevronDown,
        Copy,
        ListChecks,
        LoaderCircle,
        Printer,
        RefreshCw,
        ShieldCheck,
        TriangleAlert,
      }),
    },
  ],
  templateUrl: './matter-preparation-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatterPreparationPanelComponent {
  readonly packet = input<LegalReadinessPacket | null>(null);
  readonly loading = input(false);
  readonly preparing = input(false);
  readonly augmenting = input(false);
  readonly documentsLoading = input(false);
  readonly linkedOrderDocumentCount = input(0);
  readonly readyOrderDocumentCount = input(0);
  readonly brief = input<PreparationBrief | null>(null);
  readonly generatedLabel = input('');
  readonly actionHeading = input('Next steps');
  readonly feedbackPrompt = input('Did we miss anything important?');
  readonly freshnessLabel = input<string | null>(null);
  readonly needsRegeneration = input(false);
  readonly warnings = input<string[]>([]);
  readonly detailSections = input<LegalReadinessSection[]>([]);
  readonly sourcesPreview = input<LegalReadinessSource[]>([]);
  readonly showDetail = input(false);
  readonly displayOptions = input.required<ReadinessDisplayOptions>();

  readonly prepareRequested = output<void>();
  readonly copyRequested = output<void>();
  readonly printRequested = output<void>();
  readonly detailToggled = output<void>();

  isReadableItem(item: Record<string, unknown>): boolean {
    return isReadableReadinessAuditItem(item, this.displayOptions());
  }

  itemTitle(item: Record<string, unknown>): string {
    return readinessAuditItemTitle(item, this.displayOptions());
  }

  itemRows(item: Record<string, unknown>): { label: string; value: string }[] {
    return readinessAuditItemRows(item, this.displayOptions());
  }

  sourceTypeLabel(source: LegalReadinessSource): string {
    return readinessSourceTypeLabel(source, this.displayOptions());
  }

  sourceProviderLabel(provider: string | null | undefined): string {
    return readinessSourceProviderLabel(provider, this.displayOptions());
  }

  humanSourceRef(sourceRef: string | null | undefined): string {
    return this.displayOptions().humanSourceRef(sourceRef);
  }

  trustStateLabel(trustState: string | null | undefined): string {
    const normalized = String(trustState || '').trim().toLowerCase();
    if (normalized === 'provider_verified' || normalized === 'verified' || normalized === 'source_checked') {
      return 'Source checked';
    }
    if (normalized === 'user_verified' || normalized === 'manual' || normalized === 'accepted') {
      return 'Lawyer entered';
    }
    if (normalized === 'cannot_determine') {
      return 'Needs review';
    }
    if (normalized === 'conflicting_sources') {
      return 'Conflicting sources';
    }
    if (normalized === 'stale') {
      return 'Check freshness';
    }
    if (normalized === 'ai_inferred' || normalized === 'ai_extracted_needs_review' || normalized === 'unreviewed') {
      return 'Needs lawyer review';
    }
    return 'Source context';
  }

  trustStateClass(trustState: string | null | undefined): string {
    const normalized = String(trustState || '').trim().toLowerCase();
    if (normalized === 'cannot_determine' || normalized === 'conflicting_sources') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (normalized === 'stale') {
      return 'bg-gray-100 text-gray-700 border-gray-300';
    }
    return 'bg-gray-50 text-gray-700 border-gray-200';
  }
}
