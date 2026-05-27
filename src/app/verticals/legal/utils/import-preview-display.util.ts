import type { LegalMatterImportPreview } from '../models/legal-matter.model';

export interface LegalImportPreviewOrderDisplay {
  count: number;
  summary: string;
  foundLabel: string | null;
  missingDetails: boolean;
}

export function buildLegalImportPreviewOrderDisplay(preview: Pick<LegalMatterImportPreview, 'matter' | 'orders'>): LegalImportPreviewOrderDisplay {
  if (preview.orders.length) {
    return {
      count: preview.orders.length,
      summary: `${preview.orders.length} court order${preview.orders.length === 1 ? '' : 's'}`,
      foundLabel: `${preview.orders.length} order${preview.orders.length === 1 ? '' : 's'}`,
      missingDetails: false,
    };
  }

  const providerOrderCount = preview.matter.order_count;
  if (providerOrderCount === 0) {
    return {
      count: 0,
      summary: 'no court orders reported',
      foundLabel: 'no court orders',
      missingDetails: false,
    };
  }

  if (typeof providerOrderCount === 'number') {
    return {
      count: providerOrderCount,
      summary: `${providerOrderCount} court order record${providerOrderCount === 1 ? '' : 's'} reported`,
      foundLabel: `${providerOrderCount} order record${providerOrderCount === 1 ? '' : 's'} reported`,
      missingDetails: true,
    };
  }

  return {
    count: 0,
    summary: 'no court order details',
    foundLabel: null,
    missingDetails: true,
  };
}
