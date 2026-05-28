import type { LegalMatterImportPreview } from '../models/legal-matter.model';

export interface LegalImportPreviewOrderDisplay {
  count: number;
  summary: string;
  foundLabel: string | null;
  missingDetails: boolean;
}

export function buildLegalImportPreviewOrderDisplay(preview: Pick<LegalMatterImportPreview, 'orders'>): LegalImportPreviewOrderDisplay {
  if (preview.orders.length) {
    return {
      count: preview.orders.length,
      summary: `${preview.orders.length} court order${preview.orders.length === 1 ? '' : 's'}`,
      foundLabel: `${preview.orders.length} order${preview.orders.length === 1 ? '' : 's'}`,
      missingDetails: false,
    };
  }

  return {
    count: 0,
    summary: 'no court order details',
    foundLabel: null,
    missingDetails: false,
  };
}
