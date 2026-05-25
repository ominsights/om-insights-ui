/**
 * Vertical Manifest Registry
 * Static Shell handoff for implemented verticals. Owner workspace and Ask AI
 * read navigation/record-scope descriptors from here instead of importing
 * concrete vertical services, pages, or models.
 */

import type { RecordScopeProvider } from '@core/contracts/record-scope.contract';
import { WORKSPACE_PROJECT_RECORD_SCOPE_PROVIDER } from '@core/records/workspace-project-record-scope.provider';
import { LEGAL_MATTER_RECORD_SCOPE_PROVIDER, LEGAL_WORKSPACE_NAV_ITEMS } from './legal/legal.manifest';

export type WorkspaceVerticalNavSection = `vertical.${string}` | 'documents' | 'tools' | 'insights';

export interface WorkspaceVerticalNavItem {
  id: string;
  domain: string;
  path: string;
  label: string;
  icon: string;
  badge?: string;
  exact: boolean;
  section: WorkspaceVerticalNavSection;
  sectionLabel?: string;
  priority: number;
}

export const WORKSPACE_VERTICAL_NAV_ITEMS = [
  ...LEGAL_WORKSPACE_NAV_ITEMS,
] as const satisfies readonly WorkspaceVerticalNavItem[];

export const RECORD_SCOPE_PROVIDERS = [
  WORKSPACE_PROJECT_RECORD_SCOPE_PROVIDER,
  LEGAL_MATTER_RECORD_SCOPE_PROVIDER,
] as const satisfies readonly RecordScopeProvider[];

export function workspaceVerticalNavForDomain(domain: string | null | undefined): WorkspaceVerticalNavItem[] {
  if (!domain) {
    return [];
  }

  return WORKSPACE_VERTICAL_NAV_ITEMS
    .filter(item => item.domain === domain)
    .slice()
    .sort((a, b) => a.priority - b.priority);
}

export function recordScopeProviderForDomain(domain: string | null | undefined): RecordScopeProvider | null {
  if (!domain) {
    return null;
  }

  return RECORD_SCOPE_PROVIDERS.find(provider => provider.domain === domain) || null;
}

export function recordScopeProviderForKind(kind: string | null | undefined): RecordScopeProvider | null {
  const normalized = String(kind || '').trim().toLowerCase();
  if (!normalized) {
    return null;
  }

  return RECORD_SCOPE_PROVIDERS.find(provider => provider.kind === normalized) || null;
}

export function recordScopeProviderForScope(
  domain: string | null | undefined,
  kind: string | null | undefined,
): RecordScopeProvider | null {
  const normalizedDomain = String(domain || '').trim().toLowerCase();
  const normalizedKind = String(kind || '').trim().toLowerCase();
  if (normalizedDomain && normalizedKind) {
    const exact = RECORD_SCOPE_PROVIDERS.find(
      provider => provider.domain === normalizedDomain && provider.kind === normalizedKind,
    );
    if (exact) {
      return exact;
    }
  }
  return recordScopeProviderForKind(normalizedKind) || recordScopeProviderForDomain(normalizedDomain);
}
