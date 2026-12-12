/**
 * Konta na nick + hasło. Firebase Auth wymaga adresu e-mail, więc nick zamieniamy na adres
 * w zarezerwowanej domenie `.invalid` (RFC 2606) — nigdy nie trafi tam żadna poczta.
 * Skutek: hasła nie da się zresetować mailem (o tym informujemy przy zakładaniu konta).
 */
const DOMAIN = 'konto.fiszkimatura.invalid';
const NICK_RE = /^[a-z0-9_.-]{3,20}$/;

export const normalizeNick = (nick: string) => nick.trim().toLowerCase();

/** null = poprawny; inaczej komunikat dla użytkownika. */
export function validateNick(nick: string): string | null {
  const n = normalizeNick(nick);
  if (n.length < 3) return 'Nick musi mieć co najmniej 3 znaki.';
  if (n.length > 20) return 'Nick może mieć najwyżej 20 znaków.';
  if (!NICK_RE.test(n)) return 'Nick może zawierać tylko litery bez polskich znaków, cyfry oraz . _ -';
  return null;
}

export const nickToEmail = (nick: string) => `${normalizeNick(nick)}@${DOMAIN}`;
export const emailToNick = (email: string | null | undefined) => (email ?? '').split('@')[0];
