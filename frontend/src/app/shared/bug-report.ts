/**
 * Signaler un bug (spec) : lien mailto vers l'adresse de support, prérempli. Ouvre l'appli mail par défaut du poste
 * (Outlook…), sans dépendre d'une boîte Exchange en ligne.
 */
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
    'Ce qu\'il s\'est passé :',
    '',
    '',
    'Si besoin, joignez une capture d\'écran pour mieux expliquer le bug (Windows + Maj + S, puis collez-la ici).',
    '',
    '---',
    `Page : ${context.page}`,
    `Utilisateur : ${context.user}`,
    `Date : ${context.date.toLocaleString('fr-FR')}`,
    `Navigateur : ${context.browser}`,
  ].join('\n');
  // retours à la ligne en CRLF, comme l'attendent les clients mail ; espaces en %20 (jamais « + »)
  const encode = (text: string) => encodeURIComponent(text.replace(/\n/g, '\r\n'));
  return `mailto:${supportEmail}?subject=${encode(subject)}&body=${encode(body)}`;
}
