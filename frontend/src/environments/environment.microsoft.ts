import { AuthConfig } from './auth-config';

/**
 * Connexion Microsoft (Entra ID) : build de production et `ng serve --configuration microsoft`.
 * Valeurs publiques (pas des secrets), fournies par l'inscription de l'application dans Entra ID.
 */
export const environment: { auth: AuthConfig } = {
  auth: {
    mode: 'microsoft',
    clientId: '00000000-0000-0000-0000-000000000000',
    tenantId: '00000000-0000-0000-0000-000000000000',
    apiScope: 'api://00000000-0000-0000-0000-000000000000/access_as_user',
  },
};
