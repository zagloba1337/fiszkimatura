/**
 * Harmonogram powtórek liczony w PRZEWINIĘCIACH (obejrzanych slajdach / odpowiedziach), nie w dniach:
 *  - zła odpowiedź: pytanie wraca po ok. 100 przewinięciach (90–120),
 *  - dobra odpowiedź: wraca jako powtórka po 300–500, a przy kolejnych trafieniach odstęp się mniej
 *    więcej podwaja (najwyżej 4000),
 *  - informacja (karta) obejrzana wraca po 300–500; pomyłka w jej pytaniu ściąga ją na ok. 100.
 * Losowy rozrzut sprawia, że powtórki nie przychodzą paczkami i nie widać „tych samych pytań w kółko”.
 */

export interface Sched {
  /** licznik przewinięć, od którego pozycja znów może się pokazać */
  due: number;
  /** ostatni odstęp (w przewinięciach) */
  ivl: number;
  /** czy ostatnio umiałeś (dla informacji: czy jej pytania szły dobrze) */
  ok: boolean;
  /** ostatnia zmiana, ms od epoki (rozstrzyga przy łączeniu urządzeń) */
  last: number;
}

export const WRONG = [90, 120] as const;
export const RIGHT = [300, 500] as const;
const MAX_IVL = 4000;

type Rnd = () => number;
const between = ([lo, hi]: readonly [number, number], rnd: Rnd) => lo + Math.floor(rnd() * (hi - lo + 1));

const make = (tick: number, ivl: number, ok: boolean): Sched => ({ due: tick + ivl, ivl, ok, last: Date.now() });

/** Po odpowiedzi na pytanie (albo ocenie fiszki). `tick` = obecny licznik przewinięć. */
export function afterAnswer(prev: Sched | undefined, ok: boolean, tick: number, rnd: Rnd = Math.random): Sched {
  if (!ok) return make(tick, between(WRONG, rnd), false);
  if (!prev || !prev.ok) return make(tick, between(RIGHT, rnd), true);
  const grown = Math.round(prev.ivl * (1.8 + rnd() * 0.4));
  return make(tick, Math.min(MAX_IVL, Math.max(RIGHT[0], grown)), true);
}

/** Informacja (karta) obejrzana. Jeśli „wisi” przez błędy, wraca szybciej. */
export function afterInfoSeen(prev: Sched | undefined, tick: number, rnd: Rnd = Math.random): Sched {
  if (prev && !prev.ok) return make(tick, between(WRONG, rnd), false);
  if (prev && prev.due > tick) return prev;
  return afterAnswer(prev, true, tick, rnd);
}

/**
 * Jak odpowiedź na pytanie zmienia jego informację: błąd = informacja wraca po ok. 100 przewinięciach,
 * trafienie = informacja „odwieszona” (i nie wcześniej niż po 300).
 */
export function infoAfterQuestion(card: Sched | undefined, ok: boolean, tick: number, rnd: Rnd = Math.random): Sched | undefined {
  if (!ok) return make(tick, between(WRONG, rnd), false);
  if (!card) return undefined;
  if (!card.ok || card.due < tick + RIGHT[0]) return make(tick, between(RIGHT, rnd), true);
  return card;
}

/** Zamiana starego zapisu FSRS (sprzed tej wersji) na harmonogram w przewinięciach. */
export function fromLegacy(
  srs: Record<string, { due: number; last_review?: number }>,
  items: Record<string, { lastOk?: boolean; last: number }>,
  rnd: Rnd = Math.random,
): Record<string, Sched> {
  const out: Record<string, Sched> = {};
  for (const [id, s] of Object.entries(srs)) {
    if (!s || typeof s.due !== 'number') continue;
    const ok = items[id]?.lastOk !== false;
    const ivl = between(ok ? RIGHT : WRONG, rnd);
    out[id] = { due: ivl, ivl, ok, last: s.last_review ?? items[id]?.last ?? 0 };
  }
  return out;
}
