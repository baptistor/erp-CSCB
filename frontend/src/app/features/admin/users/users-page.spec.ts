import { AdminUser } from '../../../api/models';
import { matchesUser } from './users-page';

describe('recherche d’utilisateurs', () => {
  const user: AdminUser = { id: 1, email: 'gaelle.moreau@exemple.fr', firstName: 'Gaëlle', lastName: 'Moreau', role: 'EMPLOYEE', createdAt: '2026-11-30T10:00:00Z' };

  it('cherche dans le nom et l’adresse, sans accents ni casse', () => {
    expect(matchesUser(user, '')).toBe(true);
    expect(matchesUser(user, 'gaelle')).toBe(true);
    expect(matchesUser(user, 'MOREAU')).toBe(true);
    expect(matchesUser(user, 'exemple.fr')).toBe(true);
    expect(matchesUser(user, 'alice')).toBe(false);
  });
});
