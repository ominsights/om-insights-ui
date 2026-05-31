import { LegalSourceDisplayLabel } from './legal-display-types';

const UUID_LIKE_PATTERN = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;
const LONG_TECHNICAL_TOKEN_PATTERN = /^[a-z0-9_-]{20,}$/i;

function cleanText(value: unknown): string {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

function titleCase(value: string): string {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, char => char.toUpperCase());
}

export function isTechnicalLegalSourceId(value: string | null | undefined): boolean {
  const raw = cleanText(value);
  if (!raw) return false;
  if (UUID_LIKE_PATTERN.test(raw) || OBJECT_ID_PATTERN.test(raw)) return true;
  if (/^(snapshot|refresh|source|ledger|run|job|event|action|matter|document|doc|order)[_:]/i.test(raw)) return true;
  return LONG_TECHNICAL_TOKEN_PATTERN.test(raw) && !/\s/.test(raw);
}

export function legalSourceDisplayLabel(
  ref: unknown,
  fallback = 'Checked source',
): LegalSourceDisplayLabel {
  if (ref && typeof ref === 'object' && !Array.isArray(ref)) {
    const record = ref as Record<string, unknown>;
    const label = cleanText(record['label'] || record['title'] || record['source_label']);
    if (label && !isTechnicalLegalSourceId(label)) {
      return { label, primitive: 'source_checked', tone: 'neutral', exposeTechnicalId: false };
    }
    const sourceType = cleanText(record['source_type'] || record['type']);
    if (sourceType) {
      return legalSourceDisplayLabel(sourceType, fallback);
    }
    return { label: fallback, primitive: 'source_checked', tone: 'neutral', exposeTechnicalId: false };
  }

  const raw = cleanText(ref);
  if (!raw) {
    return { label: fallback, primitive: 'source_checked', tone: 'neutral', exposeTechnicalId: false };
  }

  const lower = raw.toLowerCase();
  const pageMatch = raw.match(/page\s*(\d+)/i);
  if (lower.startsWith('doc_') || lower.startsWith('document:') || lower.includes('order paragraph')) {
    return {
      label: pageMatch ? `Order PDF, page ${pageMatch[1]}` : 'Uploaded document',
      primitive: 'source_checked',
      tone: 'neutral',
      exposeTechnicalId: false,
    };
  }
  const timelineMatch = raw.match(/business_on_date:(\d{4}-\d{2}-\d{2})/);
  if (timelineMatch) {
    return {
      label: `Court timeline, ${timelineMatch[1]}`,
      primitive: 'source_checked',
      tone: 'neutral',
      exposeTechnicalId: false,
    };
  }
  if (lower.startsWith('post_hearing:') || lower.startsWith('hearing_outcome:')) {
    return { label: 'Hearing outcome note', primitive: 'user_confirmed', tone: 'confirmed', exposeTechnicalId: false };
  }
  if (lower.startsWith('orders[') || lower.startsWith('order:') || lower.includes('court_order')) {
    return { label: 'Court order record', primitive: 'source_checked', tone: 'neutral', exposeTechnicalId: false };
  }
  if (lower.startsWith('court_snapshot') || lower.startsWith('snapshot:') || lower.startsWith('refresh:')) {
    return { label: 'Court snapshot', primitive: 'source_checked', tone: 'neutral', exposeTechnicalId: false };
  }
  if (lower.startsWith('lawyer_note') || lower.startsWith('note:')) {
    return { label: 'Lawyer note', primitive: 'user_confirmed', tone: 'confirmed', exposeTechnicalId: false };
  }
  if (lower.startsWith('matter:')) {
    return { label: 'Matter record', primitive: 'source_checked', tone: 'neutral', exposeTechnicalId: false };
  }
  if (lower === 'ecourts_india' || lower.includes('ecourts')) {
    return { label: 'eCourts India', primitive: 'source_seen', tone: 'neutral', exposeTechnicalId: false };
  }
  if (isTechnicalLegalSourceId(raw)) {
    return { label: fallback, primitive: 'technical_debug', tone: 'neutral', exposeTechnicalId: false };
  }

  return {
    label: titleCase(raw),
    primitive: 'source_checked',
    tone: 'neutral',
    exposeTechnicalId: false,
  };
}

export function legalSourceDisplayLabels(
  refs: Array<Record<string, unknown> | string> | undefined,
  fallback = 'Checked source',
  limit = 3,
): string[] {
  return (refs ?? [])
    .map(ref => legalSourceDisplayLabel(ref, fallback).label)
    .filter(Boolean)
    .filter((label, index, all) => all.findIndex(item => item.toLowerCase() === label.toLowerCase()) === index)
    .slice(0, limit);
}

