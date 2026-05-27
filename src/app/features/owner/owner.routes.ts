/**
 * Owner Feature Routes
 * All routes under /my/* for business owner portal.
 *
 * /my/business loads BusinessWorkspaceComponent as a layout shell.
 * Its child routes render into the workspace's <router-outlet>.
 * Registration is separate from the workspace shell; legacy review redirects
 * back to My Business because the old enrichment flow has been retired.
 */
import { Routes } from '@angular/router';
import { BusinessWorkspaceComponent } from './business-workspace/business-workspace.component';

export const OWNER_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full',
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./owner-dashboard/owner-dashboard.component').then(m => m.OwnerDashboardComponent),
    title: 'Dashboard | OmInsights',
  },
  {
    path: 'chat',
    loadComponent: () => import('./owner-chat/owner-chat.component').then(m => m.OwnerChatComponent),
    title: 'Ask AI | OmInsights',
  },

  // Business registration — standalone page, no workspace shell
  {
    path: 'business/register',
    loadComponent: () => import('./business-register/business-register.component').then(m => m.BusinessRegisterComponent),
    title: 'Register Business | OmInsights',
  },
  {
    path: 'business/review',
    redirectTo: 'business',
    pathMatch: 'full',
  },

  // Business workspace — layout shell with sidebar + child routes
  {
    path: 'business',
    component: BusinessWorkspaceComponent,
    children: [
      {
        path: '',
        loadComponent: () => import('./business-workspace/views/workspace-overview/workspace-overview.component').then(m => m.WorkspaceOverviewComponent),
        title: 'My Business | OmInsights',
      },
      {
        path: 'projects',
        loadComponent: () => import('./business-workspace/views/workspace-projects/workspace-projects.component').then(m => m.WorkspaceProjectsComponent),
        title: 'Projects | OmInsights',
      },
      {
        path: 'documents',
        loadComponent: () => import('./business-workspace/views/workspace-documents/workspace-documents.component').then(m => m.WorkspaceDocumentsComponent),
        title: 'Documents | OmInsights',
      },
      {
        path: 'vertical',
        loadChildren: () => import('../../verticals/vertical.routes').then(m => m.VERTICAL_ROUTES),
      },
      {
        path: 'tools',
        loadComponent: () => import('./business-workspace/views/workspace-tools/workspace-tools.component').then(m => m.WorkspaceToolsComponent),
        title: 'AI Tools | OmInsights',
      },
      {
        path: 'workflows',
        loadComponent: () => import('./business-workspace/views/workspace-workflows/workspace-workflows.component').then(m => m.WorkspaceWorkflowsComponent),
        title: 'Workflows | OmInsights',
      },
      {
        path: 'agents',
        loadComponent: () => import('./business-workspace/views/workspace-agents/workspace-agents.component').then(m => m.WorkspaceAgentsComponent),
        title: 'AI Agents | OmInsights',
      },
      {
        path: 'tool-requests',
        loadComponent: () => import('./business-workspace/views/workspace-tool-requests/workspace-tool-requests.component').then(m => m.WorkspaceToolRequestsComponent),
        title: 'Tool Requests | OmInsights',
      },
      {
        path: 'knowledge',
        loadComponent: () => import('./business-workspace/views/workspace-knowledge/workspace-knowledge.component').then(m => m.WorkspaceKnowledgeComponent),
        title: 'Knowledge Base | OmInsights',
      },
      {
        path: 'analytics',
        redirectTo: 'subscription',
        pathMatch: 'full',
      },
      {
        path: 'subscription',
        loadComponent: () => import('./business-workspace/views/workspace-subscription/workspace-subscription.component').then(m => m.WorkspaceSubscriptionComponent),
        title: 'Plan & Usage | OmInsights',
      },
      {
        path: '**',
        redirectTo: '',
      },
    ],
  },

  // Legacy redirects
  {
    path: 'analytics',
    redirectTo: 'business/subscription',
    pathMatch: 'full',
  },
  {
    path: 'agents',
    redirectTo: 'business/agents',
    pathMatch: 'full',
  },

  {
    path: 'settings',
    loadComponent: () => import('./owner-settings/owner-settings.component').then(m => m.OwnerSettingsComponent),
    title: 'Settings | OmInsights',
  },
  {
    path: 'settings/subscription',
    redirectTo: 'business/subscription',
    pathMatch: 'full',
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];
