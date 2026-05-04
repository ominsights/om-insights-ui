export interface WorkspaceVerticalNavItem {
  id: string;
  domain: string;
  path: string;
  label: string;
  icon: string;
  badge?: string;
  exact: boolean;
  section: 'main' | 'tools' | 'insights';
  priority: number;
}

export const WORKSPACE_VERTICAL_NAV_ITEMS = [
  {
    id: 'legal.dashboard',
    domain: 'legal',
    path: '/my/business/vertical/legal',
    label: 'Dashboard',
    icon: 'layout-grid',
    exact: true,
    section: 'main',
    priority: 25,
  },
  {
    id: 'legal.matters',
    domain: 'legal',
    path: '/my/business/vertical/legal/matters',
    label: 'Matters',
    icon: 'briefcase',
    exact: false,
    section: 'main',
    priority: 30,
  },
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
