import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { environment } from '../environments/environment';
import { devAuthInterceptor } from './core/auth/dev-auth.interceptor';
import { MicrosoftAuth } from './core/auth/microsoft-auth';
import { microsoftAuthInterceptor } from './core/auth/microsoft-auth.interceptor';

const microsoft = environment.auth.mode === 'microsoft';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([microsoft ? microsoftAuthInterceptor : devAuthInterceptor])),
    provideRouter(routes, withComponentInputBinding()),
    // mode microsoft : traite le retour de Microsoft (connexion) avant la première navigation
    provideAppInitializer(() => inject(MicrosoftAuth).init()),
    // police chargée dans index.html : Material Symbols Outlined
    provideAppInitializer(() => {
      inject(MatIconRegistry).setDefaultFontSetClass('material-symbols-outlined');
    }),
  ],
};
