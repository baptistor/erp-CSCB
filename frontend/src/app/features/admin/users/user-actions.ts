import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../../api/api';
import { deleteUser, updateUserRole } from '../../../api/functions';
import { AdminUser } from '../../../api/models';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/confirm-dialog';
import { errorMessage } from '../../../shared/dates';
import { fullName } from '../../../shared/user-color';
import { PeopleStore } from '../../planning/people-store';

/**
 * Actions sur un salarié (spec, gestion des utilisateurs), avec confirmation : rôle admin, suppression. Le serveur
 * refuse de changer son propre rôle, de retirer le dernier admin et de supprimer un admin. Renvoie true si fait.
 */
@Injectable({ providedIn: 'root' })
export class UserActions {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  private readonly people = inject(PeopleStore);

  async setRole(user: AdminUser, role: 'ADMIN' | 'EMPLOYEE'): Promise<boolean> {
    const promote = role === 'ADMIN';
    const name = fullName(user);
    const ok = await this.confirm({
      title: promote ? 'Passer admin' : 'Retirer le rôle admin',
      message: promote
        ? `${name} pourra valider les demandes, gérer le calendrier du centre et les salariés.`
        : `${name} redeviendra employé et perdra l'accès à l'administration.`,
      confirmLabel: promote ? 'Passer admin' : 'Retirer admin',
    });
    if (!ok) return false;
    return this.run(async () => {
      await this.api.invoke(updateUserRole, { userId: user.id, body: { role } });
      return promote ? `${name} est maintenant admin` : `${name} n'est plus admin`;
    });
  }

  async remove(user: AdminUser): Promise<boolean> {
    const name = fullName(user);
    const ok = await this.confirm({
      title: 'Supprimer le salarié',
      message:
        `Supprimer définitivement ${name} (${user.email}) et toutes ses données : semaines type, heures sup, ` +
        `absences et solde ? Cette action est irréversible. S'il se reconnecte, un nouveau compte vierge sera créé : ` +
        `pensez aussi à retirer son accès Microsoft.`,
      confirmLabel: 'Supprimer',
    });
    if (!ok) return false;
    return this.run(async () => {
      await this.api.invoke(deleteUser, { userId: user.id });
      return `${name} a été supprimé`;
    });
  }

  private async run(action: () => Promise<string>): Promise<boolean> {
    try {
      this.snack.open(await action(), 'OK', { duration: 3000 });
      void this.people.load().catch(() => undefined);
      return true;
    } catch (error) {
      this.snack.open(errorMessage(error), 'OK', { duration: 8000 });
      return false;
    }
  }

  private async confirm(data: ConfirmDialogData): Promise<boolean> {
    return !!(await firstValueFrom(this.dialog.open(ConfirmDialog, { data }).afterClosed()));
  }
}
