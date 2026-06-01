/**
 * Timeline narrative helpers for Legal matter detail.
 *
 * Keep this file presentation-only. It decides how to avoid duplicate display
 * text, not whether a court event is legally important.
 */
import { LegalTimelineEvent } from '../models/legal-matter.model';

export interface LegalTimelineNarrative {
  businessText: string | null;
  courtOfficerText: string | null;
  plainDescription: string;
  hasRichDescription: boolean;
}

export function buildLegalTimelineNarrative(event: LegalTimelineEvent): LegalTimelineNarrative {
  const courtOfficerText = extractCourtOfficerText(event);
  const noteText = normalizeTimelineText(event.hearing_note);
  const businessText = suppressDuplicateText(extractBusinessText(event), noteText);
  const plainDescription = suppressDuplicateText(extractPlainDescription(event), noteText) ?? '';
  const hasRichDescription = Boolean(plainDescription && normalizeTimelineText(plainDescription) !== normalizeTimelineText(event.title));

  return {
    businessText,
    courtOfficerText,
    plainDescription,
    hasRichDescription,
  };
}

export function normalizeTimelineText(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function suppressDuplicateText(value: string | null, noteText: string): string | null {
  const normalized = normalizeTimelineText(value);
  if (!normalized) {
    return null;
  }
  if (
    noteText &&
    (
      normalized === noteText ||
      noteText.includes(normalized) ||
      normalized.includes(noteText)
    )
  ) {
    return null;
  }
  return value;
}

function extractBusinessText(event: LegalTimelineEvent): string | null {
  const explicitBusiness = event.business_text?.trim();
  if (explicitBusiness) {
    return explicitBusiness;
  }

  const raw = normalizedDescription(event);
  if (!raw.includes('·')) {
    return null;
  }

  const parts = raw.split('·').map(part => part.trim()).filter(Boolean);
  const firstPart = parts[0] || '';
  if (!/^Before:/i.test(firstPart)) {
    return null;
  }

  return parts.slice(1).join(' · ').trim() || null;
}

function extractCourtOfficerText(event: LegalTimelineEvent): string | null {
  const explicitOfficer = event.court_officer?.trim();
  if (explicitOfficer) {
    return explicitOfficer;
  }

  const beforeMatch = normalizedDescription(event).match(/^Before:\s*([^·]+)(?:·|$)/i);
  return beforeMatch?.[1]?.trim() || null;
}

function extractPlainDescription(event: LegalTimelineEvent): string | null {
  const businessText = extractBusinessText(event);
  if (businessText) {
    return businessText;
  }

  const raw = normalizedDescription(event);
  if (!raw) {
    return null;
  }
  if (raw.includes('·')) {
    const parts = raw.split('·').map(part => part.trim()).filter(Boolean);
    const afterJudge = parts.slice(1).join(' · ').trim();
    if (afterJudge) {
      return afterJudge;
    }
  }

  const withoutBefore = raw.replace(/^Before:\s*/i, '').trim();
  return withoutBefore && withoutBefore !== raw && !raw.includes('·') ? null : withoutBefore;
}

function normalizedDescription(event: LegalTimelineEvent): string {
  return (event.description || '').replace(/\s+/g, ' ').trim();
}
