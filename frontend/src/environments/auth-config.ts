/**
 * Mode de connexion du front :
 * - 'dev' : identité simulée par un email (header X-Dev-User), back en profil dev ;
 * - 'microsoft' : SSO Entra ID (adresses pro Microsoft), jeton envoyé au back en `Authorization: Bearer`.
 */
export type AuthConfig =
  | { mode: 'dev' }
  | {
      mode: 'microsoft';
      /** ID d'application (client) de l'inscription Entra ID. */
      clientId: string;
      /** ID du locataire (tenant) de l'entreprise : seuls ses comptes peuvent se connecter. */
      tenantId: string;
      /** Permission exposée par l'API, ex. api://<clientId>/access_as_user. */
      apiScope: string;
    };
