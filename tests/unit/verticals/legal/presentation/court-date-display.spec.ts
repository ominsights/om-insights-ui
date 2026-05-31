import { describe, expect, it } from 'vitest';

import { buildLegalCourtDateDisplay, courtDateDeltaDays } from '../../../../../src/app/verticals/legal/utils/court-date-display.util';

describe('legal court date display primitive', () => {
  const today = '2026-05-27';

  it('keeps an old provider next_date as a past listed date, not a last hearing', () => {
    const display = buildLegalCourtDateDisplay(
      {
        status: 'active',
        next_date: '2026-05-07',
        last_hearing_date: '2026-03-25',
      },
      today,
    );

    expect(display.kind).toBe('past_listed');
    expect(display.label).toBe('Past listed date');
    expect(display.dateField).toBe('next_date');
    expect(display.date).toBe('2026-05-07');
    expect(display.listedDeltaDays).toBe(-20);
  });

  it('uses last completed hearing only when no provider listed date exists', () => {
    const display = buildLegalCourtDateDisplay(
      {
        status: 'active',
        next_date: null,
        last_hearing_date: '2026-03-25',
      },
      today,
    );

    expect(display.kind).toBe('last_heard');
    expect(display.label).toBe('Last completed hearing');
    expect(display.dateField).toBe('last_hearing_date');
    expect(display.date).toBe('2026-03-25');
  });

  it('keeps disposed matters with old provider listings separate from completed hearings', () => {
    const display = buildLegalCourtDateDisplay(
      {
        status: 'disposed',
        next_date: '2026-05-07',
        last_hearing_date: '2026-03-25',
      },
      today,
    );

    expect(display.kind).toBe('past_listed_after_disposal');
    expect(display.label).toBe('Past listed after disposal');
    expect(display.dateField).toBe('next_date');
  });

  it('marks today and future provider listed dates as listings', () => {
    expect(
      buildLegalCourtDateDisplay({ status: 'active', next_date: today }, today).label,
    ).toBe('Listed today');
    expect(
      buildLegalCourtDateDisplay({ status: 'active', next_date: '2026-06-22' }, today).label,
    ).toBe('Next listed date');
  });

  it('calculates date deltas using calendar days, not wall-clock time', () => {
    expect(courtDateDeltaDays('2026-05-07', today)).toBe(-20);
    expect(courtDateDeltaDays('2026-05-27', today)).toBe(0);
    expect(courtDateDeltaDays('2026-05-28', today)).toBe(1);
  });
});
