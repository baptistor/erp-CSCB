import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../../api/api';
import { deleteUser, getAdminUsers, updateUserRole } from '../../../api/functions';
import { AdminUser } from '../../../api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/confirm-dialog';
import { errorMessage } from '../../../shared/dates';
import { fullName } from '../../../shared/user-color';
import { PeopleStore } from '../../planning/people-store';

/** Recherche sur le nom ou l'adresse, sans accents ni casse. */
export function matchesUser(user: AdminUser, query: string): boolean {
  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const q = norm(query.trim());
  return !q || norm(`${user.firstName ?? ''} ${user.lastName ?? ''} ${user.email}`).includes(q);
}

/**
 * /admin/utilisateurs (spec, gestion des utilisateurs) : rôles et suppression d'un employé. Le serveur refuse de
 * changer son propre rôle, de retirer le dernier admin et de supprimer un admin.
 */
@Component({
  selector: 'app-users-page',
  imports: [DatePipe, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Utilisateurs</h1>

    @if (users.hasValue()) {
      <div class="toolbar">
        <label class="search">
          <mat-icon>search</mat-icon>
          <input type="search" placeholder="Rechercher un nom ou une adresse" [value]="query()"
                 (input)="query.set($any($event.target).value)" aria-label="Rechercher un utilisateur" />
        </label>
        <span class="count">{{ admins() }} admin{{ admins() > 1 ? 's' : '' }} · {{ users.value().length }} comptes</span>
      </div>
      <table>
        <thead>
          <tr><th>Nom</th><th>Adresse</th><th>Rôle</th><th>Première connexion</th><th></th></tr>
        </thead>
        <tbody>
          @for (user of shown(); track user.id) {
            <tr>
              <td>{{ name(user) }} @if (user.id === meId()) { <span class="me">(vous)</span> }</td>
              <td class="email">{{ user.email }}</td>
              <td><span class="role" [class.admin]="user.role === 'ADMIN'">{{ user.role === 'ADMIN' ? 'Admin' : 'Employé' }}</span></td>
              <td>{{ user.createdAt | date: 'dd/MM/yyyy' }}</td>
              <td class="buttons">
                @if (user.id !== meId()) {
                  @if (user.role === 'ADMIN') {
                    <button mat-button type="button" [disabled]="busy()" (click)="setRole(user, 'EMPLOYEE')">Retirer admin</button>
                  } @else {
                    <button mat-button type="button" [disabled]="busy()" (click)="setRole(user, 'ADMIN')">Passer admin</button>
                    <button mat-icon-button type="button" class="delete" [disabled]="busy()" (click)="remove(user)"
                            [attr.aria-label]="'Supprimer ' + name(user)" [title]="'Supprimer ' + name(user)">
                      <mat-icon>delete</mat-icon>
                    </button>
                  }
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="5" class="empty">Aucun utilisateur ne correspond à « {{ query() }} ».</td></tr>
          }
        </tbody>
      </table>
    } @else if (users.error()) {
      <p class="error">Impossible de charger les utilisateurs.</p>
    }
  `,
  styles: `
    .info { color: var(--mat-sys-on-surface-variant); margin: 0 0 16px; max-width: 80ch; }
    code { font-size: 0.9em; }
    .toolbar { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 8px; }
    .search { display: flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 20px; min-width: 280px;
      background: var(--mat-sys-surface-container-high); color: var(--mat-sys-on-surface-variant); }
    .search input { flex: 1; border: 0; background: none; outline: none; font: var(--mat-sys-body-medium); color: var(--mat-sys-on-surface); }
    .count { font: var(--mat-sys-body-small); color: var(--mat-sys-on-surface-variant); }
    table { border-collapse: collapse; width: 100%; }
    th { text-align: left; font: var(--mat-sys-label-medium); color: var(--mat-sys-on-surface-variant); }
    th, td { padding: 6px 12px 6px 0; border-bottom: 1px solid var(--mat-sys-outline-variant); vertical-align: middle; }
    .email { color: var(--mat-sys-on-surface-variant); }
    .me { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); }
    .role { padding: 2px 10px; border-radius: 10px; font: var(--mat-sys-label-medium);
      background: var(--mat-sys-surface-container-high); }
    .role.admin { background: var(--mat-sys-tertiary-container); color: var(--mat-sys-on-tertiary-container); }
    .buttons { white-space: nowrap; text-align: right; }
    .delete { color: var(--mat-sys-error); }
    .empty, .error { color: var(--mat-sys-on-surface-variant); }
    .error { color: var(--mat-sys-error); }
  `,
})
export class UsersPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  private readonly people = inject(PeopleStore);

  private readonly auth = inject(AuthService);
  protected readonly meId = computed(() => this.auth.currentUser()?.id ?? null);
  protected readonly users = resource({ loader: () => this.api.invoke(getAdminUsers) });
  protected readonly query = signal('');
  protected readonly busy = signal(false);
  protected readonly shown = computed(() =>
    this.users.hasValue() ? this.users.value().filter((u) => matchesUser(u, this.query())) : [],
  );
  protected readonly admins = computed(() =>
    this.users.hasValue() ? this.users.value().filter((u) => u.role === 'ADMIN').length : 0,
  );

  protected name(user: AdminUser): string {
    return fullName(user);
  }

  protected async setRole(user: AdminUser, role: 'ADMIN' | 'EMPLOYEE'): Promise<void> {
    const promote = role === 'ADMIN';
    const ok = await this.confirm({
      title: promote ? 'Passer admin' : 'Retirer le rôle admin',
      message: promote
        ? `${this.name(user)} pourra valider les demandes, modifier les plannings et gérer les utilisateurs.`
        : `${this.name(user)} redeviendra employé et perdra l'accès à l'administration.`,
      confirmLabel: promote ? 'Passer admin' : 'Retirer admin',
    });
    if (!ok) return;
    await this.run(async () => {
      await this.api.invoke(updateUserRole, { userId: user.id, body: { role } });
      return promote ? `${this.name(user)} est maintenant admin` : `${this.name(user)} n'est plus admin`;
    });
  }

  protected async remove(user: AdminUser): Promise<void> {
    const ok = await this.confirm({
      title: 'Supprimer l’utilisateur',
      message:
        `Supprimer définitivement ${this.name(user)} (${user.email}) et toutes ses données : semaines type, heures sup, ` +
        `absences et solde ? Cette action est irréversible. S'il se reconnecte, un nouveau compte vierge sera créé : ` +
        `pensez aussi à retirer son accès Microsoft.`,
      confirmLabel: 'Supprimer',
    });
    if (!ok) return;
    await this.run(async () => {
      await this.api.invoke(deleteUser, { userId: user.id });
      return `${this.name(user)} a été supprimé`;
    });
  }

  private async run(action: () => Promise<string>): Promise<void> {
    this.busy.set(true);
    try {
      this.snack.open(await action(), 'OK', { duration: 3000 });
      void this.people.load().catch(() => undefined);
    } catch (error) {
      this.snack.open(errorMessage(error), 'OK', { duration: 8000 });
    }
    this.users.reload();
    this.busy.set(false);
  }

  private async confirm(data: ConfirmDialogData): Promise<boolean> {
    return !!(await firstValueFrom(this.dialog.open(ConfirmDialog, { data }).afterClosed()));
  }
}
