import { LegalDisplayTone, LegalTrustPrimitive } from './legal-display-types';

export function legalTrustStateLabel(trustState: string | null | undefined): string {
  const state = String(trustState || '').toLowerCase();
  if (state === 'user_verified' || state === 'manual' || state === 'accepted') {
    return 'Confirmed by you';
  }
  if (state === 'provider_verified' || state === 'verified' || state === 'source_checked') {
    return 'Found in checked source';
  }
  if (state === 'ai_inferred' || state === 'unreviewed' || state === 'ai_extracted_needs_review') {
    return 'AI candidate - review before relying';
  }
  if (state === 'cannot_determine') {
    return 'Not found in checked sources';
  }
  if (state === 'conflicting_sources') {
    return 'Conflicting checked sources';
  }
  if (state === 'stale') {
    return 'Needs source check';
  }
  return 'Needs review';
}

export function legalTrustPrimitiveForState(trustState: string | null | undefined): LegalTrustPrimitive {
  const state = String(trustState || '').toLowerCase();
  if (state === 'user_verified' || state === 'manual' || state === 'accepted') return 'user_confirmed';
  if (state === 'provider_verified' || state === 'verified' || state === 'source_checked') return 'source_checked';
  if (state === 'cannot_determine') return 'cannot_determine';
  if (state === 'stale' || state === 'conflicting_sources') return 'stale_or_needs_check';
  return 'ai_candidate';
}

export function legalTrustTone(primitive: LegalTrustPrimitive): LegalDisplayTone {
  if (primitive === 'user_confirmed') return 'confirmed';
  if (primitive === 'ai_candidate' || primitive === 'cannot_determine' || primitive === 'stale_or_needs_check') return 'attention';
  return 'neutral';
}

