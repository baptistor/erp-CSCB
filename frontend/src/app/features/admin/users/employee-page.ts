import { ChangeDetectionStrategy, Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../../api/api';
import { getAdminUsers, getUserBalance } from '../../../api/functions';
import { AdminUser } from '../../../api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { BALANCE_ALERT_MESSAGE, balanceAlert } from '../../../shared/my-balance';
import { formatHours } from '../../../shared/requests';
import { fullName } from '../../../shared/user-color';
import { BalancesAdmin } from '../plannings/balances-admin';
import { TypicalWeekForm } from '../plannings/typical-week-form';
import { UserActions } from './user-actions';

/** /admin/salaries/:id — fiche d'un salarié : profil (rôle, suppression), horaires (contrat, semaines type), solde. */
@Component({
  selector: 'app-employee-page',
  imports: [MatButtonModule, MatIconModule, MatTabsModule, RouterLink, TypicalWeekForm, BalancesAdmin],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a mat-button routerLink="/admin/salaries" class="back"><mat-icon>arrow_back</mat-icon> Salariés</a>

    @if (user(); as u) {
      <header>
        <h1>{{ name(u) }} @if (isMe(u)) { <span class="me">(vous)</span> }</h1>
        <span class="role" [class.admin]="u.role === 'ADMIN'">{{ u.role === 'ADMIN' ? 'Admin' : 'Employé' }}</span>
        @if (balanceHours() != null) {
          <span class="balance" [class.alert]="alert()" [title]="alert() ? alertMessage : 'Solde d\\'heures sup'">
            @if (alert()) { ⚠ }Solde : {{ hours(balanceHours()!) }}
          </span>
        }
      </header>

      <mat-tab-group>
        <mat-tab label="Profil">
          <dl class="profile">
            <dt>Adresse</dt><dd>{{ u.email }}</dd>
            <dt>Rôle</dt><dd>{{ u.role === 'ADMIN' ? 'Admin' : 'Employé' }}</dd>
          </dl>
          @if (!isMe(u)) {
            <div class="actions">
              @if (u.role === 'ADMIN') {
                <button mat-stroked-button type="button" [disabled]="busy()" (click)="setRole(u, 'EMPLOYEE')">Retirer le rôle admin</button>
              } @else {
                <button mat-stroked-button type="button" [disabled]="busy()" (click)="setRole(u, 'ADMIN')">Passer admin</button>
                <button mat-stroked-button type="button" class="delete" [disabled]="busy()" (click)="remove(u)">
                  <mat-icon>delete</mat-icon> Supprimer le salarié
                </button>
              }
            </div>
          } @else {
            <p class="hint">Vous ne pouvez pas changer votre propre rôle.</p>
          }
        </mat-tab>
        <mat-tab label="Horaires">
          <ng-template matTabContent>
            <app-typical-week-form [forUser]="u.id" />
          </ng-template>
        </mat-tab>
        <mat-tab label="Solde">
          <ng-template matTabContent>
            <app-balances-admin [forUser]="u.id" (changed)="balance.reload()" />
          </ng-template>
        </mat-tab>
      </mat-tab-group>
    } @else if (users.hasValue()) {
      <p class="error">Ce salarié n'existe pas (ou plus).</p>
    } @else if (users.error()) {
      <p class="error">Impossible de charger le salarié.</p>
    }
  `,
  styles: `
    .back { margin: -8px 0 4px -8px; }
    header { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 16px; margin-bottom: 8px; }
    h1 { margin: 0; }
    .me { font: var(--mat-sys-body-medium); color: var(--mat-sys-on-surface-variant); }
    .role { padding: 2px 10px; border-radius: 10px; font: var(--mat-sys-label-medium); background: var(--mat-sys-surface-container-high); }
    .role.admin { background: var(--mat-sys-tertiary-container); color: var(--mat-sys-on-tertiary-container); }
    .balance { font: var(--mat-sys-body-medium); color: var(--mat-sys-on-surface-variant); }
    .balance.alert { color: #b3261e; font-weight: 600; }
    .profile { display: grid; grid-template-columns: max-content 1fr; gap: 8px 24px; margin: 20px 0; }
    .profile dt { color: var(--mat-sys-on-surface-variant); }
    .profile dd { margin: 0; }
    .actions { display: flex; gap: 12px; flex-wrap: wrap; }
    .delete { color: var(--mat-sys-error); }
    .hint { color: var(--mat-sys-on-surface-variant); }
    .error { color: var(--mat-sys-error); }
  `,
})
export class EmployeePage {
  private readonly api = inject(Api);
  private readonly actions = inject(UserActions);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Paramètre de route :id. */
  readonly id = input.required<string>();
  private readonly userId = computed(() => Number(this.id()));

  protected readonly users = resource({ loader: () => this.api.invoke(getAdminUsers) });
  protected readonly user = computed<AdminUser | undefined>(() =>
    this.users.hasValue() ? this.users.value().find((u) => u.id === this.userId()) : undefined,
  );
  protected readonly balance = resource({
    params: () => ({ userId: this.userId() }),
    loader: ({ params }) => this.api.invoke(getUserBalance, params),
  });
  protected readonly balanceHours = computed(() => (this.balance.hasValue() ? this.balance.value().balance : null));
  protected readonly alert = computed(() => {
    const b = this.balanceHours();
    return b != null && balanceAlert(b);
  });
  protected readonly alertMessage = BALANCE_ALERT_MESSAGE;
  protected readonly busy = signal(false);
  protected readonly hours = formatHours;

  protected name(user: AdminUser): string {
    return fullName(user);
  }

  protected isMe(user: AdminUser): boolean {
    return user.id === this.auth.currentUser()?.id;
  }

  protected async setRole(user: AdminUser, role: 'ADMIN' | 'EMPLOYEE'): Promise<void> {
    this.busy.set(true);
    if (await this.actions.setRole(user, role)) this.users.reload();
    this.busy.set(false);
  }

  protected async remove(user: AdminUser): Promise<void> {
    this.busy.set(true);
    const done = await this.actions.remove(user);
    this.busy.set(false);
    if (done) await this.router.navigate(['/admin/salaries']);
  }
}
