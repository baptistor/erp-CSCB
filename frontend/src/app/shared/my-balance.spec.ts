import { balanceLabel } from './my-balance';

describe('solde dans l’en-tête', () => {
  it('affiche le solde, et le disponible seulement si des récups sont en attente', () => {
    expect(balanceLabel({ balance: 4, available: 4, movements: [] })).toEqual({ text: '4 h', detail: null, alert: false });
    expect(balanceLabel({ balance: 4.5, available: 2, movements: [] })).toEqual({ text: '4,5 h', detail: '2 h disponibles', alert: false });
    expect(balanceLabel({ balance: -1.25, available: -1.25, movements: [] }).text).toBe('−1,25 h');
  });

  it('alerte au-delà de 40 h', () => {
    expect(balanceLabel({ balance: 40, available: 40, movements: [] }).alert).toBe(false);
    expect(balanceLabel({ balance: 40.25, available: 30, movements: [] }).alert).toBe(true);
  });
});
