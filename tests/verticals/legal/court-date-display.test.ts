import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildLegalCourtDateDisplay, courtDateDeltaDays } from '../../../src/app/verticals/legal/utils/court-date-display.util';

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

    assert.equal(display.kind, 'past_listed');
    assert.equal(display.label, 'Past listed date');
    assert.equal(display.dateField, 'next_date');
    assert.equal(display.date, '2026-05-07');
    assert.equal(display.listedDeltaDays, -20);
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

    assert.equal(display.kind, 'last_heard');
    assert.equal(display.label, 'Last completed hearing');
    assert.equal(display.dateField, 'last_hearing_date');
    assert.equal(display.date, '2026-03-25');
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

    assert.equal(display.kind, 'past_listed_after_disposal');
    assert.equal(display.label, 'Past listed after disposal');
    assert.equal(display.dateField, 'next_date');
  });

  it('marks today and future provider listed dates as listings', () => {
    assert.equal(
      buildLegalCourtDateDisplay({ status: 'active', next_date: today }, today).label,
      'Listed today',
    );
    assert.equal(
      buildLegalCourtDateDisplay({ status: 'active', next_date: '2026-06-22' }, today).label,
      'Next listed date',
    );
  });

  it('calculates date deltas using calendar days, not wall-clock time', () => {
    assert.equal(courtDateDeltaDays('2026-05-07', today), -20);
    assert.equal(courtDateDeltaDays('2026-05-27', today), 0);
    assert.equal(courtDateDeltaDays('2026-05-28', today), 1);
  });
});
