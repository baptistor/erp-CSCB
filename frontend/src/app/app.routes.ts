import { Routes } from '@angular/router';
import { environment } from '../environments/environment';
import { adminGuard, authGuard } from './core/auth/guards';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Plannings & congés CSCB',
    loadComponent: () =>
      environment.auth.mode === 'microsoft'
        ? import('./core/auth/microsoft-login').then((m) => m.MicrosoftLogin)
        : import('./core/auth/dev-login').then((m) => m.DevLogin),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./core/layout/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'planning' },
      {
        path: 'planning',
        title: 'Plannings & congés CSCB',
        loadComponent: () =>
          import('./features/planning/planning-page').then((m) => m.PlanningPage),
      },
      {
        path: 'admin',
        canMatch: [adminGuard],
        loadChildren: () => import('./features/admin/admin.routes').then((m) => m.adminRoutes),
      },
    ],
  },
  { path: '**', redirectTo: 'planning' },
];
