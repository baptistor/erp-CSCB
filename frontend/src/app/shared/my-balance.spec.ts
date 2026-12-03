import { balanceLabel } from './my-balance';

describe('solde dans l’en-tête', () => {
  it('affiche le solde, et le disponible seulement si des récups sont en attente', () => {
    expect(balanceLabel({ balance: 4, available: 4, movements: [] })).toEqual({ text: '4 h', detail: null });
    expect(balanceLabel({ balance: 4.5, available: 2, movements: [] })).toEqual({ text: '4,5 h', detail: '2 h disponibles' });
    expect(balanceLabel({ balance: -1.25, available: -1.25, movements: [] }).text).toBe('−1,25 h');
  });
});
