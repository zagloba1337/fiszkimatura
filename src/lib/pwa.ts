/// <reference types="vite-plugin-pwa/client" />
import { registerSW } from 'virtual:pwa-register';

/** Co ile sprawdzać, czy na serwerze jest nowa wersja, gdy aplikacja jest otwarta. */
const CHECK_EVERY = 30 * 60 * 1000;

/**
 * Aplikacja przypięta do ekranu głównego (zwłaszcza na iPhonie) rzadko się „przeładowuje”:
 * system wznawia ją z pamięci, więc service worker nie sprawdza aktualizacji sam z siebie.
 * Sprawdzamy więc przy każdym powrocie do aplikacji i co pół godziny; gdy nowa wersja
 * przejmie stronę, autoUpdate przeładowuje ją automatycznie.
 */
export function initPwa() {
  if (!('serviceWorker' in navigator)) return;
  registerSW({
    immediate: true,
    onRegisteredSW(swUrl, reg) {
      if (!reg) return;
      const check = async () => {
        if (reg.installing || !navigator.onLine) return;
        try {
          // pomijamy cache HTTP, żeby zobaczyć świeży sw.js
          const res = await fetch(swUrl, { cache: 'no-store', headers: { 'cache-control': 'no-cache' } });
          if (res.status === 200) await reg.update();
        } catch {
          /* brak sieci: spróbujemy następnym razem */
        }
      };
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void check();
      });
      window.addEventListener('focus', () => void check());
      window.setInterval(() => void check(), CHECK_EVERY);
    },
  });
}
