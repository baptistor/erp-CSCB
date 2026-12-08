import { bugReportUrl } from './bug-report';

describe('signaler un bug', () => {
  it('prépare un mail (mailto) vers le support, avec la page et l’utilisateur', () => {
    const url = bugReportUrl('support@cscbsceaux.com', {
      page: 'https://planning.cscbsceaux.com/planning',
      user: 'Emma Robert <emma.robert@cscbsceaux.com>',
      date: new Date(2026, 11, 7, 10, 30),
      browser: 'Chrome',
    });
    expect(url.startsWith('mailto:support@cscbsceaux.com?')).toBe(true);
    const params = new URLSearchParams(url.slice(url.indexOf('?') + 1));
    expect(params.get('subject')).toBe('[Plannings] Bug');
    expect(params.get('body')).toContain('Page : https://planning.cscbsceaux.com/planning');
    expect(params.get('body')).toContain('Utilisateur : Emma Robert');
    expect(params.get('body')).toContain('\r\n');
    expect(params.get('body')).toContain("joignez une capture d'écran");
    expect(url).not.toContain('+');
  });
});
