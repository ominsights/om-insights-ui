import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { legalListedDateLabel } from '../../../src/app/verticals/legal/presentation/legal-date-display.util';
import { legalSourceDisplayLabel, legalSourceDisplayLabels } from '../../../src/app/verticals/legal/presentation/legal-source-label.util';
import { legalTrustStateLabel } from '../../../src/app/verticals/legal/presentation/legal-trust-display.util';

describe('legal presentation trust primitives', () => {
  it('treats past provider dates as past listings, not overdue deadlines', () => {
    const display = legalListedDateLabel('2026-05-20', '2026-05-31');

    assert.equal(display.label, 'Listed 11 day(s) ago');
    assert.equal(display.tone, 'attention');
    assert.equal(display.isProviderListing, true);
  });

  it('sanitizes technical source refs before lawyer display', () => {
    assert.equal(legalSourceDisplayLabel('refresh:abc123').label, 'Court snapshot');
    assert.equal(legalSourceDisplayLabel('550e8400-e29b-41d4-a716-446655440000').label, 'Checked source');
    assert.equal(legalSourceDisplayLabel('business_on_date:2026-05-31').label, 'Court timeline, 2026-05-31');
  });

  it('uses readable source labels from structured refs without exposing raw ids', () => {
    const labels = legalSourceDisplayLabels([
      { source_id: '550e8400-e29b-41d4-a716-446655440000' },
      { label: 'Latest order PDF' },
      'document:abc123',
    ]);

    assert.deepEqual(labels, ['Checked source', 'Latest order PDF', 'Uploaded document']);
  });

  it('softens provider verification language', () => {
    assert.equal(legalTrustStateLabel('provider_verified'), 'Found in checked source');
    assert.equal(legalTrustStateLabel('user_verified'), 'Confirmed by you');
    assert.equal(legalTrustStateLabel('ai_extracted_needs_review'), 'AI candidate - review before relying');
  });
});

