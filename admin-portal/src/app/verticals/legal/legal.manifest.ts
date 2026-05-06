import type { WorkspaceVerticalNavItem } from '../vertical-manifest';

export const LEGAL_WORKSPACE_NAV_ITEMS = [
  {
    id: 'legal.dashboard',
    domain: 'legal',
    path: '/my/business/vertical/legal',
    label: 'Legal Overview',
    icon: 'layout-grid',
    exact: true,
    section: 'vertical.case-management',
    sectionLabel: 'Case Management',
    priority: 25,
  },
  {
    id: 'legal.matters',
    domain: 'legal',
    path: '/my/business/vertical/legal/matters',
    label: 'Matters',
    icon: 'briefcase',
    exact: false,
    section: 'vertical.case-management',
    sectionLabel: 'Case Management',
    priority: 30,
  },
] as const satisfies readonly WorkspaceVerticalNavItem[];
