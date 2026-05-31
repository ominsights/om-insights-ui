/**
 * Source-backed matter date banner. It renders listed-date information without
 * deciding urgency or legal readiness in the component itself.
 */
import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  Pencil,
  RefreshCw,
  ShieldCheck,
} from 'lucide-angular';

@Component({
  selector: 'app-matter-date-banner',
  standalone: true,
  imports: [NgClass, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({ Pencil, RefreshCw, ShieldCheck }),
    },
  ],
  templateUrl: './matter-date-banner.component.html',
  styleUrl: './matter-date-banner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatterDateBannerComponent {
  readonly label = input('');
  readonly value = input('');
  readonly detail = input('');
  readonly sourceLabel = input('');
  readonly syncLabel = input('');
  readonly tone = input<'attention' | 'normal' | 'disposed' | 'stayed'>('normal');

  sourceIcon(): string {
    return this.sourceLabel() === 'eCourts source' ? 'shield-check' : 'pencil';
  }
}

