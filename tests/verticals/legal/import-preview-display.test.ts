import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { LegalMatterImportPreview } from '../../../src/app/verticals/legal/models/legal-matter.model';
import { buildLegalImportPreviewOrderDisplay } from '../../../src/app/verticals/legal/utils/import-preview-display.util';

describe('legal import preview display primitives', () => {
  it('uses actual preview order details when they are present', () => {
    const display = buildLegalImportPreviewOrderDisplay(previewWithOrders([{ order_id: 'order-1' }]));

    assert.equal(display.count, 1);
    assert.equal(display.summary, '1 court order');
    assert.equal(display.foundLabel, '1 order');
    assert.equal(display.missingDetails, false);
  });

  it('keeps absent order details neutral instead of inventing a provider count', () => {
    const display = buildLegalImportPreviewOrderDisplay(previewWithOrders([]));

    assert.equal(display.count, 0);
    assert.equal(display.summary, 'no court order details');
    assert.equal(display.foundLabel, null);
    assert.equal(display.missingDetails, false);
  });
});

function previewWithOrders(
  orders: Array<Record<string, unknown>>,
): Pick<LegalMatterImportPreview, 'orders'> {
  return {
    orders,
  } as Pick<LegalMatterImportPreview, 'orders'>;
}
