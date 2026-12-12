import { infoKey, type ItemRef } from '../content';
import type { ProgressState } from './progress';
import { shuffle, weightedShuffle } from './random';

/**
 * Algorytm feedu i quizów. Każda pozycja ma harmonogram w przewinięciach (schedule.ts)
 * i trafia do jednego koszyka:
 *  - weak  — termin minął, a ostatnio szło źle (pomyłka wraca po ok. 100 przewinięciach),
 *  - due   — termin powtórki minął, ostatnio szło dobrze (powtórka po 300–500),
 *  - fresh — jeszcze nie ruszone,
 *  - later — termin jeszcze nie minął: bierzemy dopiero, gdy nic innego nie zostało
 *            (najpierw te z najbliższym terminem), żeby feed się nie kończył.
 * Pytanie należy do informacji (karty, pole `info`): pojawia się dopiero 15–40 przewinięć po jej karcie
 * (albo po innym pytaniu do niej), żeby sprawdzało pamięć z zaskoczenia. Kolejność jest losowa,
 * ale w feedzie działy, w których ostatnio częściej są pomyłki, wypadają częściej (topicWeights).
 * Quiz i sprint (pickByNeed) nie ważą działów.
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

/**
 * Odstęp (w przewinięciach) między informacją a pytaniem do niej: 15–40, stały dla danego pytania
 * (z jego id), żeby pytanie pojawiało się „z zaskoczenia”, a nie zaraz po karcie. Ten sam odstęp
 * dzieli pytania do jednej informacji: po odpowiedzi na jedno kolejne czeka znów 15–40 slajdów.
 */
export const INFO_GAP = [15, 40] as const;
export function gapFor(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return INFO_GAP[0] + (h % (INFO_GAP[1] - INFO_GAP[0] + 1));
}

/** Kiedy (licznik przewinięć) ostatnio pokazano informację albo odpowiadano na pytanie do niej. */
function lastTouch(items: ItemRef[], p: Progress): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of items) {
    const s = p.rep[r.item.id];
    if (!s) continue;
    const k = infoKey(r.item);
    out.set(k, Math.max(out.get(k) ?? -Infinity, s.due - s.ivl));
  }
  // karta mogła nie trafić do zakresu (np. quiz z samych pytań), a i tak liczy się jej pokazanie
  for (const r of items) {
    const k = r.item.type === 'card' ? undefined : r.item.info;
    const s = k ? p.rep[k] : undefined;
    if (k && s) out.set(k, Math.max(out.get(k) ?? -Infinity, s.due - s.ivl));
  }
  return out;
}

/** Pytanie wstrzymane: jego informacja jeszcze nie była pokazana albo była przed chwilą. */
function heldBack(r: ItemRef, touched: Map<string, number>, unseenCards: Set<string>, tick: number): boolean {
  if (r.item.type === 'card' || !r.item.info) return false;
  if (unseenCards.has(r.item.info)) return true;
  return (touched.get(r.item.info) ?? -Infinity) + gapFor(r.item.id) > tick;
}

/**
 * Waga działu: im większa część jego pytań ma ostatnio złą odpowiedź, tym częściej dział
 * pojawia się w feedzie (i nowe informacje z niego, i powtórki). Wygładzone tak, że dział bez
 * odpowiedzi ma wagę 1, z samymi pomyłkami dąży do 2, a opanowany do 0,5: słabe działy
 * wracają ok. 4 razy częściej niż opanowane, ale żaden nie znika z feedu.
 */
export function topicWeights(items: ItemRef[], p: Progress): Map<string, number> {
  const stat = new Map<string, { n: number; bad: number }>();
  for (const r of items) {
    const st = stat.get(r.topic.id) ?? { n: 0, bad: 0 };
    stat.set(r.topic.id, st);
    const s = p.rep[r.item.id];
    if (r.item.type === 'card' || !s) continue;
    st.n++;
    if (!s.ok) st.bad++;
  }
  return new Map([...stat].map(([id, { n, bad }]) => [id, 0.5 + 1.5 * ((bad + 1) / (n + 3))]));
}

type Order = (list: ItemRef[]) => ItemRef[];

/** Powtórki losowo; z jednej informacji najwyżej jedna pozycja na porcję (karta ma pierwszeństwo). */
function reviewStream(weak: ItemRef[], due: ItemRef[], order: Order): ItemRef[] {
  const onePerInfo = (list: ItemRef[]) => {
    const pick = new Map<string, ItemRef>();
    for (const r of shuffle(list)) {
      const k = infoKey(r.item);
      const had = pick.get(k);
      if (!had || (r.item.type === 'card' && had.item.type !== 'card')) pick.set(k, r);
    }
    return order([...pick.values()]);
  };
  return [...onePerInfo(weak), ...onePerInfo(due)];
}

/**
 * Nowości: losowe informacje przeplatane losowymi pytaniami do informacji poznanych wcześniej
 * (najwyżej jedno pytanie na informację w porcji).
 */
function freshStream(fresh: ItemRef[], order: Order): ItemRef[] {
  const cards = order(fresh.filter((r) => r.item.type === 'card'));
  const byInfo = new Map<string, ItemRef>();
  for (const r of shuffle(fresh.filter((r) => r.item.type !== 'card'))) if (!byInfo.has(infoKey(r.item))) byInfo.set(infoKey(r.item), r);
  const questions = order([...byInfo.values()]);
  const out: ItemRef[] = [];
  for (let i = 0; cards.length + questions.length > 0; i++) {
    const want = i % 2 === 0 ? cards : questions;
    out.push((want.length > 0 ? want : want === cards ? questions : cards).shift()!);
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
  const touched = lastTouch(items, p);
  const unseenCards = new Set(items.filter((r) => r.item.type === 'card' && !p.rep[r.item.id]).map((r) => r.item.id));
  const pool = items.filter((r) => !exclude.has(r.item.id));
  const held = pool.filter((r) => heldBack(r, touched, unseenCards, p.tick));
  const heldIds = new Set(held.map((r) => r.item.id));
  const b = sortIntoBuckets(pool.filter((r) => !heldIds.has(r.item.id)), p);
  // słabsze działy częściej na początku porcji
  const w = topicWeights(items, p);
  const order: Order = (list) => weightedShuffle(list, (r) => w.get(r.topic.id) ?? 1);
  const lists = { review: reviewStream(b.weak, b.due, order), fresh: freshStream(b.fresh, order) };
  const out: ItemRef[] = [];
  const usedInfo = new Set<string>();
  for (let i = 0; out.length < limit && lists.review.length + lists.fresh.length > 0; i++) {
    const want = PATTERN[i % PATTERN.length];
    const from = lists[want].length > 0 ? want : want === 'review' ? 'fresh' : 'review';
    const r = lists[from].shift()!;
    // dwie pozycje z tej samej informacji w jednej porcji byłyby za blisko siebie
    if (usedInfo.has(infoKey(r.item))) continue;
    usedInfo.add(infoKey(r.item));
    out.push(r);
  }
  if (out.length < limit && Number.isFinite(limit)) {
    // dopełnienie: najpierw odłożone na później, na końcu wstrzymane pytania (czekają na odstęp od informacji)
    const rest = [...soonest(b.later, p), ...held.filter((r) => !unseenCards.has(r.item.info ?? ''))].filter((r) => !usedInfo.has(infoKey(r.item)));
    for (const r of rest) {
      if (out.length >= limit) break;
      if (usedInfo.has(infoKey(r.item))) continue;
      usedInfo.add(infoKey(r.item));
      out.push(r);
    }
  }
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
  // bez ważenia działów: w quizie i sprincie każdy dział ma równe szanse (ważenie tylko w feedzie)
  const fresh = shuffle(b.fresh);
  return [...shuffle(b.weak), ...shuffle(b.due), ...fresh.filter(infoSeen), ...fresh.filter((r) => !infoSeen(r)), ...soonest(b.later, p)].slice(0, n);
}
