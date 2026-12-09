import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Api } from '../../../api/api';
import { getAdminUsers, getAllBalances } from '../../../api/functions';
import { AdminUser } from '../../../api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { BALANCE_ALERT_MESSAGE, balanceAlert } from '../../../shared/my-balance';
import { formatHours } from '../../../shared/requests';
import { fullName } from '../../../shared/user-color';

/** Recherche sur le nom ou l'adresse, sans accents ni casse. */
export function matchesUser(user: AdminUser, query: string): boolean {
  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const q = norm(query.trim());
  return !q || norm(`${user.firstName ?? ''} ${user.lastName ?? ''} ${user.email}`).includes(q);
}

/**
 * /admin/salaries (spec, gestion des utilisateurs) : liste des salariés avec leur rôle et leur solde (⚠ au-delà de
 * 40 h) ; un clic ouvre la fiche (profil avec rôle et suppression, horaires, solde).
 */
@Component({
  selector: 'app-users-page',
  imports: [MatIconModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Salariés</h1>

    @if (users.hasValue()) {
      <div class="toolbar">
        <label class="search">
          <mat-icon>search</mat-icon>
          <input type="search" placeholder="Rechercher un nom ou une adresse" [value]="query()"
                 (input)="query.set($any($event.target).value)" aria-label="Rechercher un salarié" />
        </label>
        <span class="count">{{ users.value().length }} salarié{{ users.value().length > 1 ? 's' : '' }} · {{ admins() }} admin{{ admins() > 1 ? 's' : '' }}</span>
      </div>
      <table>
        <thead>
          <tr><th>Nom</th><th>Adresse</th><th>Rôle</th><th class="num">Solde</th></tr>
        </thead>
        <tbody>
          @for (user of shown(); track user.id) {
            <tr class="clickable" [routerLink]="['/admin/salaries', user.id]" [title]="'Ouvrir la fiche de ' + name(user)">
              <td><a class="name" [routerLink]="['/admin/salaries', user.id]">{{ name(user) }}</a>
                @if (user.id === meId()) { <span class="me">(vous)</span> }</td>
              <td class="email">{{ user.email }}</td>
              <td><span class="role" [class.admin]="user.role === 'ADMIN'">{{ user.role === 'ADMIN' ? 'Admin' : 'Employé' }}</span></td>
              <td class="num" [class.alert]="alert(user.id)" [title]="alert(user.id) ? alertMessage : ''">
                @if (alert(user.id)) { ⚠ }{{ balanceOf(user.id) }}
              </td>
            </tr>
          } @empty {
            <tr><td colspan="4" class="empty">Aucun salarié ne correspond à « {{ query() }} ».</td></tr>
          }
        </tbody>
      </table>
    } @else if (users.error()) {
      <p class="error">Impossible de charger les salariés.</p>
    }
  `,
  styles: `
    .toolbar { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 8px; }
    .search { display: flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 20px; min-width: 280px;
      background: var(--mat-sys-surface-container-high); color: var(--mat-sys-on-surface-variant); }
    .search input { flex: 1; border: 0; background: none; outline: none; font: var(--mat-sys-body-medium); color: var(--mat-sys-on-surface); }
    .count { font: var(--mat-sys-body-small); color: var(--mat-sys-on-surface-variant); }
    table { border-collapse: collapse; width: 100%; }
    th { text-align: left; font: var(--mat-sys-label-medium); color: var(--mat-sys-on-surface-variant); }
    th, td { padding: 6px 12px 6px 0; border-bottom: 1px solid var(--mat-sys-outline-variant); vertical-align: middle; }
    .clickable { cursor: pointer; }
    .clickable:hover { background: var(--mat-sys-surface-container); }
    .name { color: inherit; font-weight: 500; text-decoration: none; }
    .clickable:hover .name { text-decoration: underline; }
    .email { color: var(--mat-sys-on-surface-variant); }
    .me { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); }
    .role { padding: 2px 10px; border-radius: 10px; font: var(--mat-sys-label-medium);
      background: var(--mat-sys-surface-container-high); }
    .role.admin { background: var(--mat-sys-tertiary-container); color: var(--mat-sys-on-tertiary-container); }
    .num { text-align: right; white-space: nowrap; }
    .num.alert { color: #b3261e; font-weight: 600; }
    .empty { color: var(--mat-sys-on-surface-variant); }
    .error { color: var(--mat-sys-error); }
  `,
})
export class UsersPage {
  private readonly api = inject(Api);
  private readonly auth = inject(AuthService);

  protected readonly meId = computed(() => this.auth.currentUser()?.id ?? null);
  protected readonly users = resource({ loader: () => this.api.invoke(getAdminUsers) });
  private readonly balances = resource({ loader: () => this.api.invoke(getAllBalances) });
  private readonly balanceById = computed(
    () => new Map((this.balances.hasValue() ? this.balances.value() : []).map((b) => [b.userId, b.balance])),
  );
  protected readonly alertMessage = BALANCE_ALERT_MESSAGE;
  protected readonly query = signal('');
  protected readonly shown = computed(() =>
    this.users.hasValue() ? this.users.value().filter((u) => matchesUser(u, this.query())) : [],
  );
  protected readonly admins = computed(() =>
    this.users.hasValue() ? this.users.value().filter((u) => u.role === 'ADMIN').length : 0,
  );

  protected name(user: AdminUser): string {
    return fullName(user);
  }

  protected balanceOf(userId: number): string {
    const b = this.balanceById().get(userId);
    return b == null ? '—' : formatHours(b);
  }

  protected alert(userId: number): boolean {
    const b = this.balanceById().get(userId);
    return b != null && balanceAlert(b);
  }
}
