import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { MicrosoftAuth } from './microsoft-auth';

/** Mode microsoft : ajoute le jeton Entra ID aux appels de l'API ; sur 401, renvoie vers la page de connexion. */
export const microsoftAuthInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api')) return next(req);
  const microsoft = inject(MicrosoftAuth);
  const auth = inject(AuthService);
  const router = inject(Router);
  return from(microsoft.token().catch(() => null)).pipe(
    switchMap((token) => next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req)),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        auth.currentUser.set(null);
        void router.navigate(['/login']);
      }
      return throwError(() => error);
    }),
  );
};
