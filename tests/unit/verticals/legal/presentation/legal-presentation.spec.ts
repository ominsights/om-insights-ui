import { describe, expect, it } from 'vitest';

import { legalListedDateLabel } from '../../../../../src/app/verticals/legal/presentation/legal-date-display.util';
import { legalSourceDisplayLabel, legalSourceDisplayLabels } from '../../../../../src/app/verticals/legal/presentation/legal-source-label.util';
import { legalTrustStateLabel } from '../../../../../src/app/verticals/legal/presentation/legal-trust-display.util';

describe('legal presentation trust primitives', () => {
  it('treats past provider dates as past listings, not overdue deadlines', () => {
    const display = legalListedDateLabel('2026-05-20', '2026-05-31');

    expect(display.label).toBe('Listed 11 day(s) ago');
    expect(display.tone).toBe('attention');
    expect(display.isProviderListing).toBe(true);
  });

  it('sanitizes technical source refs before lawyer display', () => {
    expect(legalSourceDisplayLabel('refresh:abc123').label).toBe('Court snapshot');
    expect(legalSourceDisplayLabel('550e8400-e29b-41d4-a716-446655440000').label).toBe('Checked source');
    expect(legalSourceDisplayLabel('business_on_date:2026-05-31').label).toBe('Court timeline, 2026-05-31');
  });

  it('uses readable source labels from structured refs without exposing raw ids', () => {
    const labels = legalSourceDisplayLabels([
      { source_id: '550e8400-e29b-41d4-a716-446655440000' },
      { label: 'Latest order PDF' },
      'document:abc123',
    ]);

    expect(labels).toEqual(['Checked source', 'Latest order PDF', 'Uploaded document']);
  });

  it('softens provider verification language', () => {
    expect(legalTrustStateLabel('provider_verified')).toBe('Found in checked source');
    expect(legalTrustStateLabel('user_verified')).toBe('Confirmed by you');
    expect(legalTrustStateLabel('ai_extracted_needs_review')).toBe('AI candidate - review before relying');
  });
});
