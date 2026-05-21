/**
 * Application Routes
 * Top-level routing with lazy-loaded feature route modules.
 *
 * Public launch routes keep / as the current GTM landing alias while /legal is
 * the permanent Legal vertical landing URL. Authenticated vertical depth stays
 * under /my/business/vertical/{domain}.
 */
import { Routes } from '@angular/router';
import { authGuard, guestGuard, adminGuard, businessOwnerGuard } from '@core/guards';

export const routes: Routes = [
  // Public Routes
  {
    path: 'legal',
    loadComponent: () => import('./features/public/landing/landing.component').then(m => m.LandingComponent),
    title: 'Litigation Intelligence for Court Preparation | OmInsights',
    data: { publicVertical: 'legal', canonicalPath: '/legal' },
  },
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/public/landing/landing.component').then(m => m.LandingComponent),
    title: 'OmInsights - Litigation Intelligence for Indian Lawyers',
    data: { launchAliasFor: '/legal', publicVertical: 'legal' },
  },

  // Auth Routes (Guest Only)
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent),
    canActivate: [guestGuard],
    title: 'Sign In | OmInsights Litigation Intelligence',
  },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent),
    canActivate: [guestGuard],
    title: 'Get Early Access | OmInsights',
  },

  // Business Owner Routes
  {
    path: 'my',
    loadComponent: () => import('./features/owner/owner-layout/owner-layout.component').then(m => m.OwnerLayoutComponent),
    canActivate: [authGuard, businessOwnerGuard],
    loadChildren: () => import('./features/owner/owner.routes').then(m => m.OWNER_ROUTES),
  },

  // Admin Routes (Internal Team)
  {
    path: 'admin',
    loadComponent: () => import('./layout/main-layout/main-layout.component').then(m => m.MainLayoutComponent),
    canActivate: [authGuard, adminGuard],
    loadChildren: () => import('./features/admin/admin.routes').then(m => m.ADMIN_ROUTES),
  },

  // Legacy redirects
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

  // Catch-all
  {
    path: '**',
    redirectTo: '',
  },
];
