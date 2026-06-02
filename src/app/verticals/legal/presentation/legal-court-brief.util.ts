import type {
  LegalMatter,
  LegalMatterDocumentRole,
  LegalReadinessPacket,
  LegalTimelineEvent,
} from '../models/legal-matter.model';

export interface LegalCourtBriefAction {
  text: string;
}

export interface LegalCourtBriefDocument {
  id: string;
  filename: string;
  role: LegalMatterDocumentRole;
  status?: string | null;
}

export function legalCourtBriefLastOrder(packet: LegalReadinessPacket | null): string | null {
  const lastOrder = packet?.sections?.find(section => section.section_key === 'last_order');
  return cleanBriefText(lastOrder?.content);
}

export function legalCourtBriefActions(packet: LegalReadinessPacket | null): LegalCourtBriefAction[] {
  const explicitActions = (packet as unknown as { actions?: string[] | null })?.actions;
  if (!Array.isArray(explicitActions)) {
    return [];
  }
  return explicitActions
    .map(action => cleanBriefText(action))
    .filter((action): action is string => Boolean(action))
    .map(text => ({ text }))
    .slice(0, 4);
}

export function sortCourtBriefDocuments<T extends { id: string }>(
  documents: T[],
  roleForDocument: (documentId: string) => LegalMatterDocumentRole,
): T[] {
  const roleOrder: Record<LegalMatterDocumentRole, number> = {
    order: 0,
    pleading: 1,
    evidence: 2,
    correspondence: 3,
    note: 4,
    other: 5,
  };
  return [...documents].sort((left, right) =>
    (roleOrder[roleForDocument(left.id)] ?? 5) - (roleOrder[roleForDocument(right.id)] ?? 5)
  );
}

export function legalCourtBriefAskAiParams(matter: LegalMatter): Record<string, string> {
  return {
    matter_id: matter.matter_id,
    matter_title: matter.title,
    linked_documents: String(matter.linked_document_ids?.length ?? 0),
  };
}

export function latestTimelineOrderText(timeline: LegalTimelineEvent[]): string | null {
  const order = [...timeline]
    .reverse()
    .find(event => isOrderTimelineEvent(event) && Boolean(event.business_text || event.description || event.title));
  return cleanBriefText(order?.business_text || order?.description || order?.title);
}

function isOrderTimelineEvent(event: LegalTimelineEvent): boolean {
  const eventType = (event.event_type || '').toLowerCase();
  const title = (event.title || '').toLowerCase();
  return Boolean(event.source_order_id || event.source_order_ids?.length)
    || eventType === 'order_passed'
    || eventType === 'court_order'
    || title.includes('order passed');
}

function cleanBriefText(value: string | null | undefined): string | null {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  return text || null;
}
