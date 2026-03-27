/**
 * Admin Feature Routes
 * All routes under /admin/* for internal team.
 */
import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full',
  },
  {
    path: 'dashboard',
    loadComponent: () => import('../dashboard/dashboard.component').then(m => m.DashboardComponent),
    title: 'Admin Dashboard | OmInsights',
  },
  {
    path: 'businesses',
    children: [
      {
        path: '',
        loadComponent: () => import('../businesses/business-list/business-list.component').then(m => m.BusinessListComponent),
        title: 'All Businesses | OmInsights Admin',
      },
      {
        path: ':id',
        loadComponent: () => import('../businesses/business-detail/business-detail.component').then(m => m.BusinessDetailComponent),
        title: 'Business Details | OmInsights Admin',
      },
    ],
  },
  {
    path: 'tools',
    loadComponent: () => import('../tools/tools.component').then(m => m.ToolsComponent),
    title: 'Tools | OmInsights Admin',
  },
  {
    path: 'analytics',
    loadComponent: () => import('../analytics/analytics.component').then(m => m.AnalyticsComponent),
    title: 'Analytics | OmInsights Admin',
  },
  {
    path: 'users',
    loadComponent: () => import('../settings/settings.component').then(m => m.SettingsComponent),
    title: 'Users | OmInsights Admin',
  },
  {
    path: 'settings',
    loadComponent: () => import('../settings/settings.component').then(m => m.SettingsComponent),
    title: 'Settings | OmInsights Admin',
  },
];
