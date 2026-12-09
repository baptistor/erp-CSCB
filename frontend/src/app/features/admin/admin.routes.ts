import { Routes } from '@angular/router';

export const adminRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'demandes' },
  {
    path: 'demandes',
    title: 'Demandes à valider',
    loadComponent: () => import('./validations/validations-page').then((m) => m.ValidationsPage),
  },
  {
    path: 'calendrier',
    title: 'Calendrier du centre',
    loadComponent: () => import('./calendar/calendar-page').then((m) => m.CalendarPage),
  },
  {
    path: 'salaries',
    title: 'Salariés',
    loadComponent: () => import('./users/users-page').then((m) => m.UsersPage),
  },
  {
    path: 'salaries/:id',
    title: 'Fiche salarié',
    loadComponent: () => import('./users/employee-page').then((m) => m.EmployeePage),
  },
  // anciennes adresses (favoris, liens déjà partagés)
  { path: 'validations', redirectTo: 'demandes' },
  { path: 'plannings', redirectTo: 'calendrier' },
  { path: 'utilisateurs', redirectTo: 'salaries' },
];
