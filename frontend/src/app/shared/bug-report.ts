/** Signaler un bug (spec) : nouveau mail dans Outlook sur le web, vers l'adresse de support, prérempli. */
export function bugReportUrl(
  supportEmail: string,
  context: { page: string; user: string; date: Date; browser: string },
): string {
  const subject = '[Plannings] Bug';
  const body = [
    'Bonjour,',
    '',
    'Ce que je faisais :',
    '',
    '',
    'Ce qui s\'est passé :',
    '',
    '',
    '---',
    `Page : ${context.page}`,
    `Utilisateur : ${context.user}`,
    `Date : ${context.date.toLocaleString('fr-FR')}`,
    `Navigateur : ${context.browser}`,
  ].join('\n');
  const params = new URLSearchParams({ to: supportEmail, subject, body });
  // URLSearchParams encode les espaces en « + », qu'Outlook affiche tels quels
  return `https://outlook.office.com/mail/deeplink/compose?${params.toString().replace(/\+/g, '%20')}`;
}
