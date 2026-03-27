/**
 * Owner Feature Routes
 * All routes under /my/* for business owner portal.
 */
import { Routes } from '@angular/router';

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
  {
    path: 'business',
    children: [
      {
        path: '',
        loadComponent: () => import('./owner-business/owner-business.component').then(m => m.OwnerBusinessComponent),
        title: 'My Business | OmInsights',
      },
      {
        path: 'register',
        loadComponent: () => import('./business-register/business-register.component').then(m => m.BusinessRegisterComponent),
        title: 'Register Business | OmInsights',
      },
      {
        path: 'review',
        loadComponent: () => import('./business-review/business-review.component').then(m => m.BusinessReviewComponent),
        title: 'Review Business Profile | OmInsights',
      },
    ],
  },
  {
    path: 'analytics',
    loadComponent: () => import('./owner-analytics/owner-analytics.component').then(m => m.OwnerAnalyticsComponent),
    title: 'Analytics | OmInsights',
  },
  {
    path: 'settings',
    loadComponent: () => import('./owner-settings/owner-settings.component').then(m => m.OwnerSettingsComponent),
    title: 'Settings | OmInsights',
  },
  {
    path: 'agents',
    loadComponent: () => import('./owner-agents/owner-agents.component').then(m => m.OwnerAgentsComponent),
    title: 'AI Agents | OmInsights',
  },
];
