/**
 * Legal vertical child routes for dashboard, matter list, create/edit, detail,
 * provider import, and workspace redirects under the vertical route host.
 */
import { Routes } from '@angular/router';
import { LegalMatterApiService } from './services/legal-matter-api.service';
import { LegalMatterStore } from './stores/legal-matter.store';
import { LegalVerticalRootComponent } from './legal-vertical-root.component';

export const LEGAL_ROUTES: Routes = [
  {
    path: '',
    component: LegalVerticalRootComponent,
    providers: [LegalMatterApiService, LegalMatterStore],
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/legal-dashboard/legal-dashboard.component').then(m => m.LegalDashboardComponent),
        title: 'Legal Dashboard | OmInsights',
      },
      {
        path: 'matters',
        loadComponent: () => import('./pages/legal-matter-list/legal-matter-list.component').then(m => m.LegalMatterListComponent),
        title: 'Legal Matters | OmInsights',
      },
      {
        path: 'matters/:matterId/brief',
        loadComponent: () => import('./pages/legal-court-day-brief/legal-court-day-brief.component').then(m => m.LegalCourtDayBriefComponent),
        title: 'Court Brief | OmInsights',
      },
      {
        path: 'matters/:matterId',
        loadComponent: () => import('./pages/legal-matter-detail/legal-matter-detail.component').then(m => m.LegalMatterDetailComponent),
        title: 'Matter Detail | OmInsights',
      },
    ],
  },
];
