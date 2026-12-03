import { AuthConfig } from './auth-config';

/**
 * Connexion Microsoft (Entra ID) : build de production et `ng serve --configuration microsoft`.
 * Valeurs publiques (pas des secrets), fournies par l'inscription de l'application dans Entra ID.
 */
export const environment: { auth: AuthConfig } = {
  auth: {
    mode: 'microsoft',
    clientId: '6c4d3d37-583b-45aa-b9ea-be45f78b6f3a',
    tenantId: 'c91e35e9-a21c-4e6a-888c-5ca25fcce0c5',
    apiScope: 'api://6c4d3d37-583b-45aa-b9ea-be45f78b6f3a/access_as_user',
  },
};
