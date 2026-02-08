/**
 * Application Routes
 * Complete routing for OmInsights Admin Portal
 */

import { Routes } from '@angular/router';
import { authGuard, guestGuard, adminGuard, businessOwnerGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Public Routes
  {
    path: '',
    loadComponent: () => import('./features/public/landing/landing.component').then(m => m.LandingComponent),
    title: 'OmInsights - AI-Powered Tools for Professionals',
  },
  
  // Auth Routes (Guest Only)
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent),
    canActivate: [guestGuard],
    title: 'Login | OmInsights',
  },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent),
    canActivate: [guestGuard],
    title: 'Register | OmInsights',
  },
  
  // Business Owner Routes
  {
    path: 'my',
    loadComponent: () => import('./features/owner/owner-layout/owner-layout.component').then(m => m.OwnerLayoutComponent),
    canActivate: [authGuard, businessOwnerGuard],
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/owner/owner-dashboard/owner-dashboard.component').then(m => m.OwnerDashboardComponent),
        title: 'Dashboard | OmInsights',
      },
      {
        path: 'chat',
        loadComponent: () => import('./features/owner/owner-chat/owner-chat.component').then(m => m.OwnerChatComponent),
        title: 'Ask AI | OmInsights',
      },
      {
        path: 'business',
        children: [
          {
            path: '',
            loadComponent: () => import('./features/owner/owner-business/owner-business.component').then(m => m.OwnerBusinessComponent),
            title: 'My Business | OmInsights',
          },
          {
            path: 'register',
            loadComponent: () => import('./features/owner/business-register/business-register.component').then(m => m.BusinessRegisterComponent),
            title: 'Register Business | OmInsights',
          },
          {
            path: 'review',
            loadComponent: () => import('./features/owner/business-review/business-review.component').then(m => m.BusinessReviewComponent),
            title: 'Review Business Profile | OmInsights',
          },
        ],
      },
      {
        path: 'analytics',
        loadComponent: () => import('./features/owner/owner-analytics/owner-analytics.component').then(m => m.OwnerAnalyticsComponent),
        title: 'Analytics | OmInsights',
      },
      {
        path: 'settings',
        loadComponent: () => import('./features/owner/owner-settings/owner-settings.component').then(m => m.OwnerSettingsComponent),
        title: 'Settings | OmInsights',
      },
      {
        path: 'agents',
        loadComponent: () => import('./features/owner/owner-agents/owner-agents.component').then(m => m.OwnerAgentsComponent),
        title: 'AI Agents | OmInsights',
      },
    ],
  },
  
  // Admin Routes (Internal Team)
  {
    path: 'admin',
    loadComponent: () => import('./layout/main-layout/main-layout.component').then(m => m.MainLayoutComponent),
    canActivate: [authGuard, adminGuard],
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
        title: 'Admin Dashboard | OmInsights',
      },
      {
        path: 'businesses',
        children: [
          {
            path: '',
            loadComponent: () => import('./features/businesses/business-list/business-list.component').then(m => m.BusinessListComponent),
            title: 'All Businesses | OmInsights Admin',
          },
          {
            path: ':id',
            loadComponent: () => import('./features/businesses/business-detail/business-detail.component').then(m => m.BusinessDetailComponent),
            title: 'Business Details | OmInsights Admin',
          },
        ],
      },
      {
        path: 'tools',
        loadComponent: () => import('./features/tools/tools.component').then(m => m.ToolsComponent),
        title: 'Tools | OmInsights Admin',
      },
      {
        path: 'analytics',
        loadComponent: () => import('./features/analytics/analytics.component').then(m => m.AnalyticsComponent),
        title: 'Analytics | OmInsights Admin',
      },
      {
        path: 'users',
        loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent), // TODO: Create users component
        title: 'Users | OmInsights Admin',
      },
      {
        path: 'settings',
        loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent),
        title: 'Settings | OmInsights Admin',
      },
    ],
  },
  
  // Legacy redirect (for old bookmarks)
  {
    path: 'dashboard',
    redirectTo: 'my/dashboard',
    pathMatch: 'full',
  },
  {
    path: 'businesses',
    redirectTo: 'admin/businesses',
    pathMatch: 'full',
  },
  
  // Catch-all redirect
  {
    path: '**',
    redirectTo: '',
  },
];
