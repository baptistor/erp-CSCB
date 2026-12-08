import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { UserSummary } from '../../api/models';
import { errorMessage } from '../../shared/dates';
import { autoColorFor, colorFor, fullName } from '../../shared/user-color';
import { ColorDialog, ColorDialogData, ColorDialogResult } from './color-dialog';
import { PeopleStore } from './people-store';

const SMALL_SCREEN_PX = 900;

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/** Recherche par prénom et/ou nom, sans tenir compte des accents ni des majuscules. */
export function searchPeople(users: UserSummary[], query: string): UserSummary[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return users.filter((u) => words.every((word) => normalize(fullName(u)).includes(word)));
}

/** Menu de gauche : recherche + liste à cocher des emplois du temps affichés, comme Google Agenda (spec §1). */
@Component({
  selector: 'app-people-filter',
  imports: [MatButtonModule, MatCheckboxModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button class="head" type="button" [attr.aria-expanded]="open()" (click)="open.set(!open())">
      <span>Emplois du temps</span>
      <mat-icon>{{ open() ? 'expand_less' : 'expand_more' }}</mat-icon>
    </button>
    @if (open()) {
      <label class="search">
        <mat-icon>search</mat-icon>
        <input type="search" placeholder="Rechercher" aria-label="Rechercher un collaborateur"
               [value]="query()" (input)="query.set($any($event.target).value)" />
      </label>
      <button mat-button type="button" class="all" (click)="store.toggleAll()">
        {{ store.allSelected() ? 'Seulement moi' : 'Tout le monde' }}
      </button>
      <div class="list" role="group" aria-label="Emplois du temps affichés">
        @for (user of results(); track user.id) {
          <div class="row">
          <mat-checkbox [checked]="isMe(user) || store.selected().has(user.id)" [disabled]="isMe(user)"
                        (change)="store.toggle(user.id, $event.checked)"
                        [style.--mat-checkbox-selected-icon-color]="color(user.id)"
                        [style.--mat-checkbox-selected-focus-icon-color]="color(user.id)"
                        [style.--mat-checkbox-selected-hover-icon-color]="color(user.id)"
                        [style.--mat-checkbox-selected-pressed-icon-color]="color(user.id)"
                        [style.--mat-checkbox-disabled-selected-icon-color]="color(user.id)"
                        [style.--mat-checkbox-unselected-icon-color]="color(user.id)"
                        [style.--mat-checkbox-disabled-label-color]="'var(--mat-sys-on-surface)'">
            <span class="name" [title]="name(user)">{{ name(user) }}{{ isMe(user) ? ' (moi)' : '' }}</span>
          </mat-checkbox>
          @if (isMe(user)) {
            <button mat-icon-button type="button" class="palette" (click)="chooseColor(user)"
                    aria-label="Choisir ma couleur" title="Choisir ma couleur">
              <mat-icon [style.color]="color(user.id)">palette</mat-icon>
            </button>
          }
          </div>
        } @empty {
          <p class="empty">Aucun résultat</p>
        }
      </div>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 0; padding: 4px 8px 8px; }
    .head { display: flex; align-items: center; justify-content: space-between; padding: 8px; border: none; cursor: pointer;
      background: none; color: inherit; font: var(--mat-sys-title-small); }
    .search { display: flex; align-items: center; gap: 4px; margin: 0 8px; padding: 0 8px; border-radius: 18px;
      background: var(--mat-sys-surface-container-high); color: var(--mat-sys-on-surface-variant); }
    .search:focus-within { outline: 2px solid var(--mat-sys-primary); }
    .search mat-icon { flex: none; width: 20px; height: 20px; font-size: 20px; }
    .search input { flex: 1; min-width: 0; height: 36px; border: none; outline: none; background: none; color: var(--mat-sys-on-surface);
      font: var(--mat-sys-body-medium); }
    .all { align-self: flex-start; margin: 4px 0 0 4px; }
    /* défilement vertical seulement, et seulement si la hauteur manque ; jamais horizontal */
    .list { display: flex; flex-direction: column; min-height: 0; overflow-x: hidden; overflow-y: auto; }
    mat-checkbox { --mat-checkbox-state-layer-size: 34px; }
    /* nom trop long : coupé avec « … » (nom complet au survol), jamais de défilement horizontal */
    .name { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font: var(--mat-sys-body-medium); }
    mat-checkbox { display: block; min-width: 0; overflow: hidden; }
    mat-checkbox ::ng-deep .mdc-form-field { display: flex; width: 100%; }
    mat-checkbox ::ng-deep .mdc-checkbox { flex: none; }
    mat-checkbox ::ng-deep .mat-internal-form-field-label { flex: 1; min-width: 0; overflow: hidden; }
    .row { display: flex; align-items: center; min-width: 0; }
    .row mat-checkbox { flex: 1; min-width: 0; }
    .palette { flex: none; --mat-icon-button-state-layer-size: 32px; width: 32px; height: 32px; padding: 4px; }
    .palette mat-icon { font-size: 22px; width: 22px; height: 22px; }
    .empty { margin: 8px; color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); }
  `,
})
export class PeopleFilter {
  protected readonly store = inject(PeopleStore);
  protected readonly open = signal(window.innerWidth >= SMALL_SCREEN_PX);
  protected readonly query = signal('');
  /** Soi d'abord (toujours affiché), puis les autres dans l'ordre alphabétique. */
  protected readonly results = computed(() => {
    const me = this.store.me();
    return searchPeople(me ? [me, ...this.store.others()] : this.store.others(), this.query());
  });
  protected readonly color = colorFor;
  protected readonly name = fullName;

  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  /** Ma couleur : roue de couleurs ; enregistrée pour tous. */
  protected async chooseColor(user: UserSummary): Promise<void> {
    const data: ColorDialogData = { name: this.name(user), current: user.color ?? null, auto: autoColorFor(user.id) };
    const result = await firstValueFrom(
      this.dialog.open<ColorDialog, ColorDialogData, ColorDialogResult>(ColorDialog, { data, width: '320px' }).afterClosed(),
    );
    if (!result) return;
    try {
      await this.store.setMyColor(result.color);
      this.snack.open(result.color ? 'Couleur enregistrée' : 'Couleur automatique rétablie', 'OK', { duration: 3000 });
    } catch (error) {
      this.snack.open(errorMessage(error), 'OK', { duration: 6000 });
    }
  }

  protected isMe(user: UserSummary): boolean {
    return user.id === this.store.meId();
  }
}
