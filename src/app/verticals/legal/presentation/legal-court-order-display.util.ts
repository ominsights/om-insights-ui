/**
 * Builds lawyer-facing court-order display records from checked source payloads.
 * This is presentation mapping only and must not infer legal effect from orders.
 */
import {
  LegalMatterSourceSnapshot,
  LegalMatterSourceSnapshotOrder,
  LegalObligation,
} from '../models/legal-matter.model';
import { CourtOrderRecord } from '../models/legal-matter-detail-view.model';

export interface LegalCourtOrderDisplayOptions {
  snapshot: LegalMatterSourceSnapshot | null | undefined;
  obligations: LegalObligation[];
  formatDate: (dateValue: string | null | undefined) => string;
  humanSourceRef: (sourceRef: string | null | undefined) => string;
}

export function buildLegalCourtOrderRecords(options: LegalCourtOrderDisplayOptions): CourtOrderRecord[] {
  const obligations = options.obligations
    .filter(obligation => obligation.action_type === 'imported_order_review' || Boolean(obligation.source_order_id));

  const liveStatusByOrderId = new Map<string, { pdfStatus: string; documentId: string }>();
  for (const obligation of obligations) {
    const orderId = obligation.source_order_id;
    if (orderId) {
      liveStatusByOrderId.set(orderId, {
        pdfStatus: obligation.source_order_pdf_status || '',
        documentId: obligation.source_order_document_id || '',
      });
    }
  }

  const snapshotOrders = options.snapshot?.orders ?? [];

  if (snapshotOrders.length) {
    return snapshotOrders
      .map((order, index) => toCourtOrderRecord(order, index, liveStatusByOrderId, options.formatDate))
      .filter((order): order is CourtOrderRecord => Boolean(order));
  }

  return obligations
    .map((obligation, index) => toCourtOrderRecordFromObligation(obligation, index, options.humanSourceRef))
    .filter((order): order is CourtOrderRecord => Boolean(order));
}

function toCourtOrderRecord(
  order: unknown,
  index: number,
  liveStatusByOrderId: Map<string, { pdfStatus: string; documentId: string }>,
  formatDate: (dateValue: string | null | undefined) => string
): CourtOrderRecord | null {
  const record = asRecord(order) as Partial<LegalMatterSourceSnapshotOrder> & Record<string, unknown>;
  const orderDate = asString(record.order_date);
  const filename = asString(record.filename);
  const orderId = asString(record.order_id);
  const rawTitle = asString(record.title);

  const displayFilename = filename
    ? (orderDate && !filename.startsWith(orderDate) ? `${orderDate.slice(0, 10)}_${filename}` : filename)
    : null;

  const title = rawTitle || displayFilename || `Court order ${index + 1}`;
  const subtitle = [orderDate ? formatDate(orderDate) : '', displayFilename || filename]
    .filter(Boolean)
    .join(' · ') || 'Order metadata from court data';
  const searchText = displayFilename || filename || '';
  const recordId = orderId || filename || String(index);
  const liveStatus = orderId ? liveStatusByOrderId.get(orderId) : undefined;

  return {
    id: `${recordId}-${index}`,
    title,
    subtitle,
    orderUrl: openableOrderUrl(asString(record.order_url)),
    textAvailable: Boolean(record.text_available),
    markdownAvailable: Boolean(record.markdown_available),
    warningCount: Number(record['warning_count'] ?? 0),
    searchText,
    pdfStatus: liveStatus?.pdfStatus
      || asString(record.pdf_status)
      || asString(record['source_order_pdf_status'])
      || '',
    linkedDocumentId: liveStatus?.documentId
      || asString(record.document_id)
      || asString(record['source_order_document_id'])
      || '',
  };
}

function toCourtOrderRecordFromObligation(
  obligation: LegalObligation,
  index: number,
  humanSourceRef: (sourceRef: string | null | undefined) => string
): CourtOrderRecord | null {
  const sourceRef = obligation.source_order_id || obligation.source_ref || obligation.action_id || String(index);
  return {
    id: `${sourceRef}-${index}`,
    title: obligation.source_order_id ? 'Order record' : `Order review ${index + 1}`,
    subtitle: [
      obligation.description,
      obligation.source_order_id ? 'Court order record' : humanSourceRef(sourceRef),
    ].filter(Boolean).join(' · '),
    orderUrl: '',
    textAvailable: false,
    markdownAvailable: false,
    warningCount: 0,
    searchText: '',
    pdfStatus: obligation.source_order_pdf_status || '',
    linkedDocumentId: obligation.source_order_document_id || '',
  };
}

function openableOrderUrl(value: string): string {
  if (!value) {
    return '';
  }
  try {
    const url = new URL(value);
    const isEcourtsApiPdfUrl = url.hostname === 'webapi.ecourtsindia.com' && url.pathname.endsWith('.pdf');
    return isEcourtsApiPdfUrl ? '' : value;
  } catch {
    return '';
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function asString(value: unknown): string {
  return String(value ?? '').trim();
}
