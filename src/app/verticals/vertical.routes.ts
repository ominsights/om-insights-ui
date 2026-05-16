/**
 * Lazy vertical route mount for My Business. It selects the active vertical route
 * tree by domain while keeping the owner shell vertical-neutral.
 */
import { Routes } from '@angular/router';
import { verticalDomainMatchGuard } from './vertical-domain-match.guard';

export const VERTICAL_ROUTES: Routes = [
  {
    path: 'legal',
    canMatch: [verticalDomainMatchGuard('legal')],
    loadChildren: () => import('./legal/legal.routes').then(m => m.LEGAL_ROUTES),
  },
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./vertical-default-redirect.component').then(m => m.VerticalDefaultRedirectComponent),
  },
];
