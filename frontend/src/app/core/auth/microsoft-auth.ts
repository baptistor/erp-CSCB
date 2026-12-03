import { Injectable } from '@angular/core';
import type { AccountInfo, IPublicClientApplication } from '@azure/msal-browser';
import { environment } from '../../../environments/environment';

/** Page où Microsoft renvoie après la connexion (elle finit la connexion puis va au planning). */
const LOGIN_PATH = '/login';

/**
 * Connexion Microsoft (Entra ID) par redirection, via MSAL. Le jeton d'accès de l'API est obtenu en silence (cache,
 * renouvellement) et envoyé au back ; si Microsoft exige une interaction (session expirée…), on repasse par la page
 * de connexion Microsoft.
 */
@Injectable({ providedIn: 'root' })
export class MicrosoftAuth {
  private client: IPublicClientApplication | null = null;
  private scopes: string[] = [];
  private interactionRequired: (abstract new (...args: never[]) => Error) | null = null;

  /** À appeler au démarrage de l'appli (mode microsoft) : traite le retour de Microsoft après connexion. */
  async init(): Promise<void> {
    const auth = environment.auth;
    if (auth.mode !== 'microsoft') return;
    this.scopes = [auth.apiScope];
    // chargé à part : la librairie n'alourdit pas l'appli en mode dev
    const msal = await import('@azure/msal-browser');
    this.interactionRequired = msal.InteractionRequiredAuthError;
    const client = new msal.PublicClientApplication({
      auth: {
        clientId: auth.clientId,
        authority: `https://login.microsoftonline.com/${auth.tenantId}`,
        redirectUri: window.location.origin + LOGIN_PATH,
        postLogoutRedirectUri: window.location.origin + LOGIN_PATH,
      },
      // sessionStorage : la connexion ne survit pas à la fermeture de l'onglet (poste partagé)
      cache: { cacheLocation: 'sessionStorage' },
    });
    await client.initialize();
    const result = await client.handleRedirectPromise();
    const account = result?.account ?? client.getAllAccounts()[0] ?? null;
    client.setActiveAccount(account);
    this.client = client;
  }

  account(): AccountInfo | null {
    return this.client?.getActiveAccount() ?? null;
  }

  /** Redirige vers la page de connexion Microsoft. */
  async login(): Promise<void> {
    await this.require().loginRedirect({ scopes: this.scopes, prompt: 'select_account' });
  }

  /** Jeton d'accès de l'API ; null si personne n'est connecté. */
  async token(): Promise<string | null> {
    const client = this.require();
    const account = client.getActiveAccount();
    if (!account) return null;
    try {
      return (await client.acquireTokenSilent({ scopes: this.scopes, account })).accessToken;
    } catch (error) {
      if (this.interactionRequired && error instanceof this.interactionRequired) {
        await client.acquireTokenRedirect({ scopes: this.scopes, account });
      }
      throw error;
    }
  }

  /**
   * Déconnexion de l'appli uniquement : oublie le compte et ses jetons, sans fermer la session Microsoft du navigateur
   * (pas de mot de passe ni double authentification à redemander pour se reconnecter).
   */
  async logout(): Promise<void> {
    const client = this.require();
    await client.clearCache({ account: client.getActiveAccount() });
    client.setActiveAccount(null);
  }

  private require(): IPublicClientApplication {
    if (!this.client) throw new Error('Connexion Microsoft non initialisée');
    return this.client;
  }
}
