import type { ItemRef } from '../content';
import type { ProgressState } from './progress';
import { shuffle } from './random';
import { recallChance } from './srs';

/**
 * Algorytm feedu i quizów. Każda odpowiedź (feed, quiz, minigra, sprint, fiszka) zapisuje
 * pamięć FSRS pozycji, a tutaj dzielimy pozycje na cztery koszyki:
 *  - weak  — ostatnia odpowiedź była błędna,
 *  - due   — termin powtórki minął (szansa, że pamiętasz, spadła poniżej ~90%),
 *  - fresh — jeszcze nie ruszone,
 *  - known — opanowane, termin powtórki w przyszłości.
 * Karty z teorią nie mają odpowiedzi: nowa karta trafia przed pierwsze pytanie swojego działu,
 * a już widziana wraca do „due”, gdy w jej dziale są pytania, z którymi masz kłopot.
 */
export type Bucket = 'weak' | 'due' | 'fresh' | 'known';

type Progress = Pick<ProgressState, 'items' | 'srs'>;

export function bucketOf(r: ItemRef, p: Progress, now: number, weakTopics: Set<string>): Bucket {
  if (r.item.type === 'card') {
    if (!p.items[r.item.id]?.seen) return 'fresh';
    return weakTopics.has(r.topic.id) ? 'due' : 'known';
  }
  const s = p.srs[r.item.id];
  if (!s) return 'fresh';
  if (p.items[r.item.id]?.lastOk === false) return 'weak';
  return s.due <= now ? 'due' : 'known';
}

export function sortIntoBuckets(items: ItemRef[], p: Progress, now = Date.now()): Record<Bucket, ItemRef[]> {
  const weakTopics = new Set<string>();
  for (const r of items) {
    const s = p.srs[r.item.id];
    if (r.item.type !== 'card' && s && (p.items[r.item.id]?.lastOk === false || s.due <= now)) weakTopics.add(r.topic.id);
  }
  const out: Record<Bucket, ItemRef[]> = { weak: [], due: [], fresh: [], known: [] };
  for (const r of items) out[bucketOf(r, p, now, weakTopics)].push(r);

  // Najbardziej zapomniane najpierw; karty teorii (bez FSRS) — losowo między nimi.
  const chance = (r: ItemRef) => (p.srs[r.item.id] ? recallChance(p.srs[r.item.id], now) : 0.5);
  out.weak = shuffle(out.weak);
  out.due = shuffle(out.due).sort((a, b) => chance(a) - chance(b));
  out.fresh = cardsFirst(shuffle(out.fresh));
  out.known = shuffle(out.known);
  return out;
}

/**
 * Wzór przeplotu na każde 10 slajdów: 4 powtórki (pomylone/zaległe), 5 nowych, 1 opanowana.
 * Gdy koszyk jest pusty, slot bierze z następnego w kolejności — feed nigdy nie staje.
 */
const PATTERN: ('review' | 'fresh' | 'known')[] = [
  'review', 'fresh', 'review', 'fresh', 'fresh', 'review', 'known', 'fresh', 'review', 'fresh',
];
const FALLBACK = {
  review: ['review', 'fresh', 'known'],
  fresh: ['fresh', 'review', 'known'],
  known: ['known', 'review', 'fresh'],
} as const;

export function buildQueue(items: ItemRef[], p: Progress, now = Date.now()): ItemRef[] {
  const b = sortIntoBuckets(items, p, now);
  const lists = { review: [...b.weak, ...b.due], fresh: b.fresh, known: b.known };
  const out: ItemRef[] = [];
  for (let i = 0; out.length < items.length; i++) {
    const from = FALLBACK[PATTERN[i % PATTERN.length]].find((k) => lists[k].length > 0);
    if (!from) break;
    out.push(lists[from].shift()!);
  }
  return out;
}

/**
 * Do quizu i minigier: najpierw to, czego nie umiesz (pomylone, zaległe), potem nowe,
 * a opanowane tylko, gdy reszty zabraknie.
 */
export function pickByNeed(items: ItemRef[], p: Progress, n: number, now = Date.now()): ItemRef[] {
  const b = sortIntoBuckets(items, p, now);
  return [...b.weak, ...b.due, ...shuffle(b.fresh), ...b.known].slice(0, n);
}

function cardsFirst(fresh: ItemRef[]): ItemRef[] {
  const out: ItemRef[] = [];
  const placed = new Set<ItemRef>();
  const cardsByTopic = new Map<string, ItemRef[]>();
  for (const r of fresh) {
    if (r.item.type !== 'card') continue;
    const list = cardsByTopic.get(r.topic.id) ?? [];
    list.push(r);
    cardsByTopic.set(r.topic.id, list);
  }
  const put = (r: ItemRef) => {
    if (placed.has(r)) return;
    placed.add(r);
    out.push(r);
  };
  for (const r of fresh) {
    if (r.item.type === 'card') {
      put(r);
      continue;
    }
    // Przed pierwszym pytaniem z działu wstaw jedną jeszcze niepokazaną kartę z tego działu.
    const next = cardsByTopic.get(r.topic.id)?.find((c) => !placed.has(c));
    if (next) put(next);
    put(r);
  }
  return out;
}
