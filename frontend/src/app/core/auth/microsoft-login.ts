import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import { MicrosoftAuth } from './microsoft-auth';

/**
 * Connexion par compte Microsoft professionnel (Entra ID). Microsoft renvoie sur cette page après connexion : si le
 * back reconnaît le compte, on va au planning ; sinon (domaine non autorisé…) on l'explique.
 */
@Component({
  selector: 'app-microsoft-login',
  imports: [MatButtonModule, MatCardModule, MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-card class="login" appearance="outlined">
      <mat-card-header>
        <mat-card-title>Plannings &amp; congés</mat-card-title>
        <mat-card-subtitle>Connectez-vous avec votre compte professionnel</mat-card-subtitle>
      </mat-card-header>
      <mat-card-content>
        @if (checking()) {
          <mat-spinner diameter="32" />
        } @else if (refused(); as account) {
          <p class="error">
            Le compte <strong>{{ account }}</strong> n'a pas accès à l'application. Connectez-vous avec votre adresse
            professionnelle, ou contactez un administrateur.
          </p>
          <button mat-stroked-button type="button" (click)="switchAccount()">Changer de compte</button>
        } @else {
          <button mat-flat-button type="button" class="ms" (click)="login()">
            <svg viewBox="0 0 21 21" aria-hidden="true">
              <rect x="1" y="1" width="9" height="9" fill="#f25022" /><rect x="11" y="1" width="9" height="9" fill="#7fba00" />
              <rect x="1" y="11" width="9" height="9" fill="#00a4ef" /><rect x="11" y="11" width="9" height="9" fill="#ffb900" />
            </svg>
            Se connecter avec Microsoft
          </button>
          @if (error()) {
            <p class="error">{{ error() }}</p>
          }
        }
      </mat-card-content>
    </mat-card>
  `,
  styles: `
    :host { display: flex; justify-content: center; padding: 48px 16px; }
    .login { width: 100%; max-width: 420px; }
    mat-card-content { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; padding-top: 24px; }
    .ms svg { width: 18px; height: 18px; margin-right: 8px; vertical-align: -3px; }
    .error { color: var(--mat-sys-error); margin: 0; }
  `,
})
export class MicrosoftLogin implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly microsoft = inject(MicrosoftAuth);
  private readonly router = inject(Router);

  protected readonly checking = signal(true);
  /** Compte Microsoft connecté mais refusé par le back. */
  protected readonly refused = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    const account = this.microsoft.account();
    if (account) {
      if (await this.auth.loadMe()) {
        await this.router.navigate(['/planning']);
        return;
      }
      this.refused.set(account.username);
    }
    this.checking.set(false);
  }

  protected async login(): Promise<void> {
    this.error.set(null);
    try {
      await this.microsoft.login();
    } catch {
      this.error.set('Connexion Microsoft impossible pour le moment. Réessayez.');
    }
  }

  /** Oublie le compte refusé et propose de choisir un autre compte Microsoft. */
  protected async switchAccount(): Promise<void> {
    await this.microsoft.logout();
    this.refused.set(null);
    await this.login();
  }
}
