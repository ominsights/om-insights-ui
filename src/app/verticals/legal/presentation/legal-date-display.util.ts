import { courtDateDeltaDays } from '../utils/court-date-display.util';
import { LegalDateDisplayLabel, LegalDisplayTone } from './legal-display-types';

export function legalListedDateLabel(
  dateValue: string | null | undefined,
  todayIso?: string,
): LegalDateDisplayLabel {
  const days = courtDateDeltaDays(dateValue, todayIso);
  if (days === null) {
    return { label: 'Date not shown', tone: 'neutral', isProviderListing: false };
  }
  if (days < -1) {
    return { label: `Listed ${Math.abs(days)} day(s) ago`, tone: 'attention', isProviderListing: true };
  }
  if (days === -1) {
    return { label: 'Listed yesterday', tone: 'attention', isProviderListing: true };
  }
  if (days === 0) {
    return { label: 'Listed today', tone: 'attention', isProviderListing: true };
  }
  if (days === 1) {
    return { label: 'Listed tomorrow', tone: 'neutral', isProviderListing: true };
  }
  if (days <= 30) {
    return { label: `Listed in ${days} days`, tone: 'neutral', isProviderListing: true };
  }
  return { label: 'Future listed date', tone: 'neutral', isProviderListing: true };
}

export function legalDateToneClass(tone: LegalDisplayTone): string {
  if (tone === 'failure') return 'bg-rose-50 text-rose-800 border-rose-200';
  if (tone === 'attention') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (tone === 'pending') return 'bg-sky-50 text-sky-800 border-sky-200';
  if (tone === 'confirmed') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  return 'bg-slate-50 text-slate-700 border-slate-200';
}

export function legalDateTextClass(tone: LegalDisplayTone): string {
  if (tone === 'failure') return 'text-rose-800';
  if (tone === 'attention') return 'text-amber-800';
  if (tone === 'pending') return 'text-sky-800';
  if (tone === 'confirmed') return 'text-emerald-800';
  return 'text-slate-700';
}

