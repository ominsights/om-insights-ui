import type { ResponsiveRouteCase } from './types';

const coreOwnerStates = ['default', 'empty', 'error'] as const;

export const RESPONSIVE_ROUTES: ResponsiveRouteCase[] = [
  { slug: 'public_landing', path: '/', shell: 'public', authContext: 'guest', states: ['default'] },
  { slug: 'public_legal_landing', path: '/legal', shell: 'public', authContext: 'guest', states: ['default'] },
  { slug: 'auth_login', path: '/login', shell: 'auth', authContext: 'guest', states: ['default'] },
  { slug: 'auth_register', path: '/register', shell: 'auth', authContext: 'guest', states: ['default'] },
  { slug: 'owner_dashboard', path: '/my/dashboard', shell: 'owner', authContext: 'owner-with-business', states: [...coreOwnerStates] },
  { slug: 'owner_chat', path: '/my/chat', shell: 'owner', authContext: 'owner-with-business', states: [...coreOwnerStates] },
  { slug: 'owner_business_register', path: '/my/business/register', shell: 'owner', authContext: 'owner-with-business', states: ['default'] },
  { slug: 'owner_business_review', path: '/my/business/review', shell: 'owner', authContext: 'owner-with-business', states: ['default'] },
  { slug: 'workspace_overview', path: '/my/business', shell: 'workspace', authContext: 'owner-with-business', states: ['default'] },
  { slug: 'workspace_documents', path: '/my/business/documents', shell: 'workspace', authContext: 'owner-with-business', states: [...coreOwnerStates] },
  { slug: 'workspace_knowledge', path: '/my/business/knowledge', shell: 'workspace', authContext: 'owner-with-business', states: [...coreOwnerStates] },
  { slug: 'workspace_tools', path: '/my/business/tools', shell: 'workspace', authContext: 'owner-with-business', states: [...coreOwnerStates] },
  { slug: 'workspace_workflows', path: '/my/business/workflows', shell: 'workspace', authContext: 'owner-with-business', states: ['default', 'empty'] },
  { slug: 'workspace_agents', path: '/my/business/agents', shell: 'workspace', authContext: 'owner-with-business', states: ['default', 'empty'] },
  { slug: 'workspace_tool_requests', path: '/my/business/tool-requests', shell: 'workspace', authContext: 'owner-with-business', states: ['default', 'empty'] },
  { slug: 'workspace_subscription', path: '/my/business/subscription', shell: 'workspace', authContext: 'owner-with-business', states: ['default'] },
  { slug: 'workspace_projects', path: '/my/business/projects', shell: 'workspace', authContext: 'owner-with-business', states: ['default', 'empty'] },
  { slug: 'legal_dashboard', path: '/my/business/vertical/legal', shell: 'workspace', authContext: 'owner-with-business', states: ['default'] },
  { slug: 'legal_matters', path: '/my/business/vertical/legal/matters', shell: 'workspace', authContext: 'owner-with-business', states: ['default'] },
  { slug: 'legal_matter_detail', path: '/my/business/vertical/legal/matters/matter_sample_001', shell: 'workspace', authContext: 'owner-with-business', states: ['default'] },
  { slug: 'owner_settings', path: '/my/settings', shell: 'owner', authContext: 'owner-with-business', states: ['default'] },
  { slug: 'admin_dashboard', path: '/admin/dashboard', shell: 'admin', authContext: 'admin', states: ['default'] },
  { slug: 'admin_businesses', path: '/admin/businesses', shell: 'admin', authContext: 'admin', states: ['default'] },
  { slug: 'admin_tools', path: '/admin/tools', shell: 'admin', authContext: 'admin', states: ['default'] },
  { slug: 'admin_analytics', path: '/admin/analytics', shell: 'admin', authContext: 'admin', states: ['default'] },
  { slug: 'admin_users', path: '/admin/users', shell: 'admin', authContext: 'admin', states: ['default'] },
  { slug: 'admin_settings', path: '/admin/settings', shell: 'admin', authContext: 'admin', states: ['default'] },
];
