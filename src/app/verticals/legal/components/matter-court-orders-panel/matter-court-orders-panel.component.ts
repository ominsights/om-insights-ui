/**
 * Court-order display panel for the matter detail page. It owns order metadata
 * rendering only; linking and opening actions stay in the parent workflow.
 */
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgClass } from '@angular/common';
import {
  FileText,
  Link2,
  LoaderCircle,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  Search,
  Upload,
} from 'lucide-angular';
import { CourtOrderRecord } from '../../models/legal-matter-detail-view.model';

@Component({
  selector: 'app-matter-court-orders-panel',
  standalone: true,
  imports: [NgClass, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({ FileText, Link2, LoaderCircle, Search, Upload }),
    },
  ],
  templateUrl: './matter-court-orders-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatterCourtOrdersPanelComponent {
  readonly orders = input<CourtOrderRecord[]>([]);
  readonly loading = input(false);
  readonly hasSnapshot = input(false);
  readonly embedded = input(false);

  readonly openAllPdfs = output<void>();
  readonly linkPdfManually = output<CourtOrderRecord>();
  readonly uploadPdfRequested = output<CourtOrderRecord>();

  readonly pdfAvailableCount = computed(() =>
    this.orders().filter(order => order.orderUrl || (order.pdfStatus === 'downloaded' && order.linkedDocumentId)).length
  );

  readonly shouldShow = computed(() => this.orders().length > 0 || (this.loading() && this.hasSnapshot()));
}
