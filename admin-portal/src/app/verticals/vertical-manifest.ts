import { LEGAL_WORKSPACE_NAV_ITEMS } from './legal/legal.manifest';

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

export function workspaceVerticalNavForDomain(domain: string | null | undefined): WorkspaceVerticalNavItem[] {
  if (!domain) {
    return [];
  }

  return WORKSPACE_VERTICAL_NAV_ITEMS
    .filter(item => item.domain === domain)
    .slice()
    .sort((a, b) => a.priority - b.priority);
}
