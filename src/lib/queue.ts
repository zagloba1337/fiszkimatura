import { infoKey, type ItemRef } from '../content';
import type { ProgressState } from './progress';
import { shuffle } from './random';

/**
 * Algorytm feedu i quizów. Każda pozycja ma harmonogram w przewinięciach (schedule.ts)
 * i trafia do jednego koszyka:
 *  - weak  — termin minął, a ostatnio szło źle (pomyłka wraca po ok. 100 przewinięciach),
 *  - due   — termin powtórki minął, ostatnio szło dobrze (powtórka po 300–500),
 *  - fresh — jeszcze nie ruszone,
 *  - later — termin jeszcze nie minął: bierzemy dopiero, gdy nic innego nie zostało
 *            (najpierw te z najbliższym terminem), żeby feed się nie kończył.
 * Pytanie należy do informacji (karty, pole `info`): nowe pytanie pojawia się dopiero po jej karcie,
 * a przy powtórkach karta idzie przed swoimi pytaniami. Kolejność jest losowa dla każdego wejścia.
 */
export type Bucket = 'weak' | 'due' | 'fresh' | 'later';

type Progress = Pick<ProgressState, 'rep' | 'tick'>;

export function bucketOf(r: ItemRef, p: Progress): Bucket {
  const s = p.rep[r.item.id];
  if (!s) return 'fresh';
  if (s.due > p.tick) return 'later';
  return s.ok ? 'due' : 'weak';
}

export function sortIntoBuckets(items: ItemRef[], p: Progress): Record<Bucket, ItemRef[]> {
  const out: Record<Bucket, ItemRef[]> = { weak: [], due: [], fresh: [], later: [] };
  for (const r of items) out[bucketOf(r, p)].push(r);
  return out;
}

/** Pozycje „na później”, od najbliższego terminu (do dopełnienia, gdy nic innego nie zostało). */
const soonest = (later: ItemRef[], p: Progress) => [...later].sort((a, b) => p.rep[a.item.id].due - p.rep[b.item.id].due);

/** Powtórki pogrupowane po informacji: grupy losowo, w grupie karta przed pytaniami. */
function reviewStream(weak: ItemRef[], due: ItemRef[]): ItemRef[] {
  const grouped = (list: ItemRef[]) => {
    const groups = new Map<string, ItemRef[]>();
    for (const r of shuffle(list)) {
      const k = infoKey(r.item);
      groups.set(k, [...(groups.get(k) ?? []), r]);
    }
    return [...groups.values()].flatMap((g) => [...g.filter((r) => r.item.type === 'card'), ...g.filter((r) => r.item.type !== 'card')]);
  };
  return [...grouped(weak), ...grouped(due)];
}

/**
 * Nowości: losowe informacje, a ich pytania wchodzą do puli „gotowych” po pokazaniu karty
 * (co najmniej jeden slajd odstępu). Pytania do informacji poznanej wcześniej są gotowe od razu.
 */
function freshStream(fresh: ItemRef[]): ItemRef[] {
  const cards = shuffle(fresh.filter((r) => r.item.type === 'card'));
  const cardIds = new Set(cards.map((r) => r.item.id));
  const waiting = new Map<string, ItemRef[]>();
  const ready: { r: ItemRef; from: number }[] = [];
  for (const r of shuffle(fresh.filter((r) => r.item.type !== 'card'))) {
    const k = infoKey(r.item);
    if (cardIds.has(k)) waiting.set(k, [...(waiting.get(k) ?? []), r]);
    else ready.push({ r, from: 0 }); // informacja już znana (albo brak karty w tym zakresie)
  }
  const out: ItemRef[] = [];
  let ci = 0;
  let takeQuestion = ready.length > 0 && cards.length === 0;
  while (ci < cards.length || ready.length > 0) {
    const pos = out.length;
    const usable = ready.filter((x) => x.from <= pos);
    if (takeQuestion && usable.length > 0) {
      const pick = usable[Math.floor(Math.random() * usable.length)];
      ready.splice(ready.indexOf(pick), 1);
      out.push(pick.r);
    } else if (ci < cards.length) {
      const card = cards[ci++];
      out.push(card);
      for (const q of waiting.get(card.item.id) ?? []) ready.push({ r: q, from: pos + 2 });
    } else {
      // zostały tylko pytania czekające na odstęp: bierzemy najwcześniej dostępne
      ready.sort((a, b) => a.from - b.from);
      out.push(ready.shift()!.r);
    }
    takeQuestion = !takeQuestion;
  }
  return out;
}

/** Na każde 5 slajdów: 2 powtórki i 3 nowości; gdy jednej puli zabraknie, bierzemy z drugiej. */
const PATTERN: ('review' | 'fresh')[] = ['review', 'fresh', 'fresh', 'review', 'fresh'];

export interface QueueOptions {
  /** id, których teraz nie pokazujemy (czekają już w kolejce albo były na ekranie przed chwilą) */
  exclude?: ReadonlySet<string>;
  /** ile slajdów dobrać; feed dobiera małymi porcjami, żeby powtórki wskakiwały na bieżąco */
  limit?: number;
}

/**
 * Kolejna porcja feedu: powtórki (pomylone i zaległe) przeplatane nowościami. Gdy ich brakuje,
 * dopełnia pozycjami z najbliższym terminem, więc feed się nie kończy (chyba że zakres jest pusty).
 */
export function buildQueue(items: ItemRef[], p: Progress, { exclude = new Set(), limit = Infinity }: QueueOptions = {}): ItemRef[] {
  const b = sortIntoBuckets(items.filter((r) => !exclude.has(r.item.id)), p);
  const lists = { review: reviewStream(b.weak, b.due), fresh: freshStream(b.fresh) };
  const out: ItemRef[] = [];
  for (let i = 0; out.length < limit && lists.review.length + lists.fresh.length > 0; i++) {
    const want = PATTERN[i % PATTERN.length];
    const from = lists[want].length > 0 ? want : want === 'review' ? 'fresh' : 'review';
    out.push(lists[from].shift()!);
  }
  if (out.length < limit && Number.isFinite(limit)) out.push(...soonest(b.later, p).slice(0, limit - out.length));
  return out;
}

/**
 * Do quizu i minigier (same pytania): najpierw pomylone, potem zaległe powtórki, potem nowe
 * (najpierw te, których informację już znasz), a na końcu te z najbliższym terminem.
 */
export function pickByNeed(items: ItemRef[], p: Progress, n: number): ItemRef[] {
  const qs = items.filter((r) => r.item.type !== 'card');
  const b = sortIntoBuckets(qs, p);
  const infoSeen = (r: ItemRef) => !!p.rep[infoKey(r.item)];
  const fresh = shuffle(b.fresh);
  return [...shuffle(b.weak), ...shuffle(b.due), ...fresh.filter(infoSeen), ...fresh.filter((r) => !infoSeen(r)), ...soonest(b.later, p)].slice(0, n);
}
