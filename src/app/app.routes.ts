import { Routes } from '@angular/router';
import { authGuard, shellRoutes } from '@tinya-code/gas-admin-ui';
import { schemas } from './schemas/registry';

const firstResource = schemas[0]?.id || 'dashboard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: firstResource },
  {
    path: 'login',
    loadComponent: () => import('@tinya-code/gas-admin-ui').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadChildren: () => shellRoutes,
  },
  { path: '**', redirectTo: firstResource },
];
