import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { LegalMatterImportPreview } from '../../../src/app/verticals/legal/models/legal-matter.model';
import { buildLegalImportPreviewOrderDisplay } from '../../../src/app/verticals/legal/utils/import-preview-display.util';

describe('legal import preview display primitives', () => {
  it('treats provider-confirmed zero orders as a found fact, not missing data', () => {
    const display = buildLegalImportPreviewOrderDisplay(previewWithOrders(0, []));

    assert.equal(display.count, 0);
    assert.equal(display.summary, 'no court orders reported');
    assert.equal(display.foundLabel, 'no court orders');
    assert.equal(display.missingDetails, false);
  });

  it('flags order details as missing when provider reports order records but preview has none', () => {
    const display = buildLegalImportPreviewOrderDisplay(previewWithOrders(2, []));

    assert.equal(display.count, 2);
    assert.equal(display.summary, '2 court order records reported');
    assert.equal(display.foundLabel, '2 order records reported');
    assert.equal(display.missingDetails, true);
  });

  it('uses actual preview order details when they are present', () => {
    const display = buildLegalImportPreviewOrderDisplay(previewWithOrders(0, [{ order_id: 'order-1' }]));

    assert.equal(display.count, 1);
    assert.equal(display.summary, '1 court order');
    assert.equal(display.foundLabel, '1 order');
    assert.equal(display.missingDetails, false);
  });

  it('keeps unknown order state distinct from provider-confirmed zero', () => {
    const display = buildLegalImportPreviewOrderDisplay(previewWithOrders(undefined, []));

    assert.equal(display.count, 0);
    assert.equal(display.summary, 'no court order details');
    assert.equal(display.foundLabel, null);
    assert.equal(display.missingDetails, true);
  });
});

function previewWithOrders(
  orderCount: number | undefined,
  orders: Array<Record<string, unknown>>,
): Pick<LegalMatterImportPreview, 'matter' | 'orders'> {
  return {
    matter: {
      order_count: orderCount,
    },
    orders,
  } as Pick<LegalMatterImportPreview, 'matter' | 'orders'>;
}
