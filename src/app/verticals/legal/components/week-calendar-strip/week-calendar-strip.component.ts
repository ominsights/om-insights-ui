import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { LegalDashboardMatterSummary, LegalDashboardSummary } from '../../models/legal-matter.model';
import { legalCourtDateIsoFromDate, legalCourtTodayIso } from '../../utils/court-date-display.util';

interface WeekCalendarDay {
  label: string;
  date: string;
  count: number;
  isToday: boolean;
}

@Component({
  selector: 'app-week-calendar-strip',
  standalone: true,
  templateUrl: './week-calendar-strip.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WeekCalendarStripComponent {
  readonly summary = input<LegalDashboardSummary | null>(null);
  readonly activeDate = input<string | null>(null);
  readonly selectedDate = output<string>();

  readonly days = computed<WeekCalendarDay[]>(() => {
    const todayIso = legalCourtTodayIso();
    const monday = mondayForIsoDate(todayIso);
    return Array.from({ length: 6 }, (_, index) => {
      const day = new Date(monday);
      day.setUTCDate(monday.getUTCDate() + index);
      const iso = legalCourtDateIsoFromDate(day);
      return {
        label: day.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' }),
        date: iso,
        count: this.countForDate(iso),
        isToday: iso === todayIso,
      };
    });
  });

  private countForDate(iso: string): number {
    const summary = this.summary();
    if (!summary) {
      return 0;
    }
    const seen = new Set<string>();
    for (const matter of [...summary.today, ...summary.this_week, ...summary.upcoming]) {
      if (matter.next_date === iso) {
        seen.add(matter.matter_id);
      }
    }
    return seen.size;
  }
}

function mondayForIsoDate(iso: string): Date {
  const date = new Date(`${iso}T00:00:00.000Z`);
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() - (weekday - 1));
  return date;
}
