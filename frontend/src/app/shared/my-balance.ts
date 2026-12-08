import { computed, inject, Injectable, signal } from '@angular/core';
import { Api } from '../api/api';
import { getMyBalance } from '../api/functions';
import { Balance } from '../api/models';
import { formatHours } from './requests';

/** Au-delà de ce solde, il faut impérativement poser des récupérations (spec). */
export const BALANCE_ALERT_HOURS = 40;
export const BALANCE_ALERT_MESSAGE = `Au-delà de ${BALANCE_ALERT_HOURS} h, il faut impérativement poser des récupérations`;

export function balanceAlert(hours: number): boolean {
  return hours > BALANCE_ALERT_HOURS;
}

/** Texte du solde affiché dans l'en-tête : « 4 h », le disponible s'il diffère (récups en attente), alerte > 40 h. */
export function balanceLabel(balance: Balance): { text: string; detail: string | null; alert: boolean } {
  const pending = balance.balance - balance.available;
  return {
    text: formatHours(balance.balance),
    detail: pending > 0 ? `${formatHours(balance.available)} disponibles` : null,
    alert: balanceAlert(balance.balance),
  };
}

/** Mon solde d'heures sup (solde + disponible), partagé entre l'en-tête et le planning. */
@Injectable({ providedIn: 'root' })
export class MyBalanceStore {
  private readonly api = inject(Api);

  readonly balance = signal<Balance | null>(null);
  readonly available = computed(() => this.balance()?.available ?? null);

  async load(): Promise<void> {
    try {
      this.balance.set(await this.api.invoke(getMyBalance));
    } catch {
      this.balance.set(null);
    }
  }
}
