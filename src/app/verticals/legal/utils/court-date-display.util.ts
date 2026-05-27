import type { LegalCaseLifecycleState, LegalMatterStatus } from '../models/legal-matter.model';

export type LegalCourtDateDisplayKind =
  | 'next_listed'
  | 'listed_today'
  | 'past_listed'
  | 'listed_after_disposal'
  | 'past_listed_after_disposal'
  | 'listed_while_stayed'
  | 'past_listed_while_stayed'
  | 'last_heard'
  | 'case_status'
  | 'awaiting_listing';

export interface LegalCourtDateRecord {
  status?: LegalMatterStatus | string | null;
  next_date?: string | null;
  last_hearing_date?: string | null;
  case_lifecycle?: { state?: LegalCaseLifecycleState | string | null } | null;
}

export interface LegalCourtDateDisplay {
  kind: LegalCourtDateDisplayKind;
  label: string;
  date: string | null;
  dateField: 'next_date' | 'last_hearing_date' | null;
  listedDeltaDays: number | null;
  hasTerminalLifecycle: boolean;
  hasStayedLifecycle: boolean;
}

export function buildLegalCourtDateDisplay(
  matter: LegalCourtDateRecord | null | undefined,
  todayIso = legalLocalTodayIso(),
): LegalCourtDateDisplay {
  const status = normalizedCourtDateText(matter?.status);
  const lifecycleState = normalizedCourtDateText(matter?.case_lifecycle?.state);
  const nextDate = normalizedCourtDateText(matter?.next_date);
  const lastHearingDate = normalizedCourtDateText(matter?.last_hearing_date);
  const terminal = status === 'disposed' || ['disposed', 'abated', 'transferred'].includes(lifecycleState);
  const stayed = status === 'stayed' || lifecycleState === 'stayed';
  const listedDeltaDays = courtDateDeltaDays(nextDate, todayIso);

  if (nextDate) {
    if (terminal) {
      return courtDateDisplay(
        listedDeltaDays !== null && listedDeltaDays < 0 ? 'past_listed_after_disposal' : 'listed_after_disposal',
        listedDeltaDays !== null && listedDeltaDays < 0 ? 'Past listed after disposal' : 'Listed after disposal',
        nextDate,
        'next_date',
        listedDeltaDays,
        terminal,
        stayed,
      );
    }
    if (stayed) {
      return courtDateDisplay(
        listedDeltaDays !== null && listedDeltaDays < 0 ? 'past_listed_while_stayed' : 'listed_while_stayed',
        listedDeltaDays !== null && listedDeltaDays < 0 ? 'Past listed date' : 'Listed while stayed',
        nextDate,
        'next_date',
        listedDeltaDays,
        terminal,
        stayed,
      );
    }
    if (listedDeltaDays !== null && listedDeltaDays < 0) {
      return courtDateDisplay('past_listed', 'Past listed date', nextDate, 'next_date', listedDeltaDays, terminal, stayed);
    }
    if (listedDeltaDays === 0) {
      return courtDateDisplay('listed_today', 'Listed today', nextDate, 'next_date', listedDeltaDays, terminal, stayed);
    }
    return courtDateDisplay('next_listed', 'Next listed date', nextDate, 'next_date', listedDeltaDays, terminal, stayed);
  }

  if (terminal || stayed) {
    return courtDateDisplay('case_status', 'Case status', null, null, null, terminal, stayed);
  }
  if (lastHearingDate) {
    return courtDateDisplay(
      'last_heard',
      'Last completed hearing',
      lastHearingDate,
      'last_hearing_date',
      null,
      terminal,
      stayed,
    );
  }
  return courtDateDisplay('awaiting_listing', 'Awaiting listing', null, null, null, terminal, stayed);
}

export function courtDateDeltaDays(dateValue: string | null | undefined, todayIso = legalLocalTodayIso()): number | null {
  const targetMs = legalDateOnlyUtcMs(dateValue);
  const todayMs = legalDateOnlyUtcMs(todayIso);
  if (targetMs === null || todayMs === null) {
    return null;
  }
  return Math.round((targetMs - todayMs) / 86_400_000);
}

export function legalLocalTodayIso(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
}

function courtDateDisplay(
  kind: LegalCourtDateDisplayKind,
  label: string,
  date: string | null,
  dateField: 'next_date' | 'last_hearing_date' | null,
  listedDeltaDays: number | null,
  hasTerminalLifecycle: boolean,
  hasStayedLifecycle: boolean,
): LegalCourtDateDisplay {
  return { kind, label, date, dateField, listedDeltaDays, hasTerminalLifecycle, hasStayedLifecycle };
}

function legalDateOnlyUtcMs(dateValue: string | null | undefined): number | null {
  const raw = normalizedCourtDateText(dateValue);
  if (!raw) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (!match) {
    return null;
  }
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function normalizedCourtDateText(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}
