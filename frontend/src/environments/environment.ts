import { AuthConfig } from './auth-config';

/** Développement : connexion simulée (back lancé en profil dev). */
export const environment: { auth: AuthConfig } = {
  auth: { mode: 'dev' },
};
