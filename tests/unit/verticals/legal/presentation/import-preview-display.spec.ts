import { describe, expect, it } from 'vitest';

import type { LegalMatterImportPreview } from '../../../../../src/app/verticals/legal/models/legal-matter.model';
import { buildLegalImportPreviewOrderDisplay } from '../../../../../src/app/verticals/legal/utils/import-preview-display.util';

describe('legal import preview display primitives', () => {
  it('uses actual preview order details when they are present', () => {
    const display = buildLegalImportPreviewOrderDisplay(previewWithOrders([{ order_id: 'order-1' }]));

    expect(display.count).toBe(1);
    expect(display.summary).toBe('1 court order');
    expect(display.foundLabel).toBe('1 order');
    expect(display.missingDetails).toBe(false);
  });

  it('keeps absent order details neutral instead of inventing a provider count', () => {
    const display = buildLegalImportPreviewOrderDisplay(previewWithOrders([]));

    expect(display.count).toBe(0);
    expect(display.summary).toBe('no court order details');
    expect(display.foundLabel).toBeNull();
    expect(display.missingDetails).toBe(false);
  });
});

function previewWithOrders(
  orders: Array<Record<string, unknown>>,
): Pick<LegalMatterImportPreview, 'orders'> {
  return {
    orders,
  } as unknown as Pick<LegalMatterImportPreview, 'orders'>;
}
