/**
 * Source-backed case overview panel. This component renders facts and checked
 * source context, while the parent page remains responsible for data loading.
 */
import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  ChevronDown,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
} from 'lucide-angular';
import { LegalMatter } from '../../models/legal-matter.model';
import {
  CaseDiaryItem,
  CaseDiarySection,
  LegalContextItem,
} from '../../models/legal-matter-detail-view.model';

@Component({
  selector: 'app-matter-overview-panel',
  standalone: true,
  imports: [NgClass, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({ ChevronDown }),
    },
  ],
  templateUrl: './matter-overview-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatterOverviewPanelComponent {
  readonly matter = input.required<LegalMatter>();
  readonly embedded = input(false);
  readonly caseSections = input<CaseDiarySection[]>([]);
  readonly legalContextItems = input<LegalContextItem[]>([]);
  readonly detailItems = input<CaseDiaryItem[]>([]);
}
