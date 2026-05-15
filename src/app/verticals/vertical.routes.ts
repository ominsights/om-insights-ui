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
    redirectTo: 'legal',
    pathMatch: 'full',
  },
];
