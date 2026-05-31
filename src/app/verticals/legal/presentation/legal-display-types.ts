/**
 * Legal presentation primitives are UI-only. They describe how a source-backed
 * fact should feel on screen, not whether the fact is legally true.
 */
export type LegalTrustPrimitive =
  | 'source_seen'
  | 'source_checked'
  | 'user_confirmed'
  | 'ai_candidate'
  | 'cannot_determine'
  | 'stale_or_needs_check'
  | 'technical_debug';

export type LegalDisplayTone = 'neutral' | 'attention' | 'pending' | 'failure' | 'confirmed';

export interface LegalSourceDisplayLabel {
  label: string;
  primitive: LegalTrustPrimitive;
  tone: LegalDisplayTone;
  exposeTechnicalId: boolean;
}

export interface LegalDateDisplayLabel {
  label: string;
  tone: LegalDisplayTone;
  isProviderListing: boolean;
}

