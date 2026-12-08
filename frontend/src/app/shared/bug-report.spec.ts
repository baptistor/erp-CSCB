import { bugReportUrl } from './bug-report';

describe('signaler un bug', () => {
  it('ouvre un mail Outlook vers le support, avec la page et l’utilisateur', () => {
    const url = new URL(
      bugReportUrl('support@cscbsceaux.com', {
        page: 'https://planning.cscbsceaux.com/planning',
        user: 'Emma Robert <emma.robert@cscbsceaux.com>',
        date: new Date(2026, 11, 7, 10, 30),
        browser: 'Chrome',
      }),
    );
    expect(url.origin + url.pathname).toBe('https://outlook.office.com/mail/deeplink/compose');
    expect(url.searchParams.get('to')).toBe('support@cscbsceaux.com');
    expect(url.searchParams.get('subject')).toBe('[Plannings] Bug');
    expect(url.searchParams.get('body')).toContain('Page : https://planning.cscbsceaux.com/planning');
    expect(url.searchParams.get('body')).toContain('Utilisateur : Emma Robert');
    expect(url.toString()).not.toContain('+');
  });
});
