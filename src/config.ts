/**
 * Adres repozytorium na GitHubie (np. "https://github.com/uzytkownik/fiszkimatura").
 * Gdy jest ustawiony, przy każdej pozycji pojawia się link „Zgłoś błąd” (gotowe issue).
 */
export const REPO_URL: string = 'https://github.com/zagloba1337/fiszkimatura';

export function reportIssueUrl(itemId: string, topicTitle: string): string | null {
  if (!REPO_URL) return null;
  const title = `Błąd w treści: ${itemId}`;
  const body = `Dział: ${topicTitle}\nPozycja: ${itemId}\n\nCo jest nie tak?\n\n`;
  return `${REPO_URL}/issues/new?labels=tresc&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
