import { describe, expect, it } from 'vitest';
import { afterAnswer, afterInfoSeen, fromLegacy, infoAfterQuestion } from '../src/lib/schedule';
import { buildQueue, gapFor, pickByNeed, sortIntoBuckets, topicWeights, withFollowUps } from '../src/lib/queue';
import { planReview } from '../src/lib/review';
import type { ItemRef } from '../src/content';

const T = 1000; // obecny licznik przewinięć
const gap = (s: { due: number }) => s.due - T;
const lo = () => 0;
const hi = () => 0.999;

describe('harmonogram w przewinięciach', () => {
  it('zła odpowiedź: wraca po ok. 100 przewinięciach', () => {
    expect(gap(afterAnswer(undefined, false, T, lo))).toBe(90);
    expect(gap(afterAnswer(undefined, false, T, hi))).toBe(120);
  });
  it('dobra odpowiedź: po 300–500, kolejne trafienia mniej więcej podwajają odstęp', () => {
    const first = afterAnswer(undefined, true, T, lo);
    expect(gap(first)).toBe(300);
    expect(gap(afterAnswer(undefined, true, T, hi))).toBe(500);
    const second = afterAnswer(first, true, T, lo);
    expect(gap(second)).toBe(540);
    expect(gap(afterAnswer({ ...second, ivl: 3000 }, true, T))).toBe(4000);
  });
  it('po pomyłce kolejna dobra odpowiedź znów daje 300–500', () => {
    const bad = afterAnswer(undefined, false, T, lo);
    expect(gap(afterAnswer(bad, true, T, lo))).toBe(300);
  });
  it('informacja: obejrzana wraca po 300–500, pomyłka w jej pytaniu ściąga ją na ok. 100', () => {
    const seen = afterInfoSeen(undefined, T, lo);
    expect(gap(seen)).toBe(300);
    const hurt = infoAfterQuestion(seen, false, T, lo)!;
    expect(gap(hurt)).toBe(90);
    expect(hurt.ok).toBe(false);
    expect(infoAfterQuestion(hurt, true, T, lo)!.ok).toBe(true);
    expect(infoAfterQuestion(undefined, true, T)).toBeUndefined();
  });
  it('przenosi stary zapis FSRS', () => {
    const s = fromLegacy({ a: { due: 5, last_review: 3 } }, { a: { lastOk: false, last: 3 } }, lo);
    expect(s.a).toEqual({ due: 90, ivl: 90, ok: false, last: 3 });
  });
});

describe('kolejka feedu', () => {
  const topic = { id: 't', subject: 'fizyka', title: 'T', order: 1, items: [] } as never;
  const ref = (id: string, type: string, info?: string): ItemRef => ({ item: { id, type, info } as never, topic });
  const at = (due: number, ok: boolean) => ({ due, ivl: 100, ok, last: 1 });

  it('dzieli na pomylone, zaległe, nowe i odłożone na później', () => {
    const items = [ref('later', 'tf'), ref('weak', 'tf'), ref('new', 'tf'), ref('due', 'mcq')];
    const rep = { later: at(T + 50, true), weak: at(T - 1, false), due: at(T, true) };
    const b = sortIntoBuckets(items, { rep, tick: T });
    expect([b.weak, b.due, b.fresh, b.later].map((l) => l.map((r) => r.item.id))).toEqual([['weak'], ['due'], ['new'], ['later']]);
  });

  it('odłożone tylko na dopełnienie porcji, od najbliższego terminu; wykluczonych nie bierze', () => {
    const items = [ref('a', 'tf'), ref('b', 'tf'), ref('c', 'tf'), ref('d', 'tf')];
    const rep = { a: at(T + 300, true), b: at(T + 20, false), d: at(T + 5, true) };
    const q = buildQueue(items, { rep, tick: T }, { exclude: new Set(['d']), limit: 3 });
    expect(q.map((r) => r.item.id)).toEqual(['c', 'b', 'a']);
  });

  it('pytanie czeka na swoją informację i pojawia się dopiero 15–40 przewinięć po niej', () => {
    const items = [ref('c1', 'card'), ref('q1', 'tf', 'c1'), ref('q2', 'mcq', 'c1'), ref('x', 'tf')];
    // karta jeszcze nieobejrzana: jej pytań nie ma w porcji
    expect(buildQueue(items, { rep: {}, tick: T }, { limit: 10 }).map((r) => r.item.id).sort()).toEqual(['c1', 'x']);
    const seenAt = (t: number) => ({ c1: { due: t + 400, ivl: 400, ok: true, last: 1 } });
    const g = gapFor('q1');
    expect(g).toBeGreaterThanOrEqual(15);
    expect(g).toBeLessThanOrEqual(40);
    // przed upływem odstępu q1 nie wchodzi jako nowość
    const early = buildQueue([ref('q1', 'tf', 'c1')], { rep: seenAt(T - g + 1), tick: T });
    expect(early).toHaveLength(0);
    const late = buildQueue([ref('q1', 'tf', 'c1')], { rep: seenAt(T - g), tick: T });
    expect(late.map((r) => r.item.id)).toEqual(['q1']);
  });

  it('z jednej informacji najwyżej jedna pozycja w porcji', () => {
    const items = [ref('c1', 'card'), ref('q1', 'tf', 'c1'), ref('q2', 'mcq', 'c1'), ref('q3', 'tf', 'c1')];
    const rep = { c1: { due: T + 500, ivl: 1000, ok: true, last: 1 } };
    for (let n = 0; n < 10; n++) expect(buildQueue(items, { rep, tick: T }, { limit: 10 }).filter((r) => r.item.type !== 'card')).toHaveLength(1);
  });

  it('kolejność jest losowa (różna przy kolejnych wejściach)', () => {
    const items = Array.from({ length: 30 }, (_, i) => ref(`c${i}`, 'card'));
    const orders = new Set(Array.from({ length: 5 }, () => buildQueue(items, { rep: {}, tick: T }).map((r) => r.item.id).join()));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('działy z pomyłkami pojawiają się częściej, ale opanowane nie znikają', () => {
    const tA = { ...(topic as object), id: 'A' } as never;
    const tB = { ...(topic as object), id: 'B' } as never;
    const inT = (t: never, id: string, type = 'card'): ItemRef => ({ item: { id, type } as never, topic: t });
    // w dziale A ostatnie odpowiedzi złe, w B dobre (pytania czekają na później, nie wchodzą do porcji)
    const answered = [...Array.from({ length: 8 }, (_, i) => inT(tA, `qa${i}`, 'tf')), ...Array.from({ length: 8 }, (_, i) => inT(tB, `qb${i}`, 'tf'))];
    const rep = Object.fromEntries(answered.map((r) => [r.item.id, at(T + 999, r.topic.id === 'A' ? false : true)]));
    const w = topicWeights(answered, { rep, tick: T });
    expect(w.get('A')).toBeGreaterThan(1.5);
    expect(w.get('B')).toBeLessThan(0.75);
    // nowe informacje: po 40 z każdego działu, porcja 12
    const cards = [...Array.from({ length: 40 }, (_, i) => inT(tA, `a${i}`)), ...Array.from({ length: 40 }, (_, i) => inT(tB, `b${i}`))];
    let a = 0;
    let b = 0;
    for (let n = 0; n < 200; n++)
      for (const r of buildQueue([...cards, ...answered], { rep, tick: T }, { limit: 12 })) r.topic.id === 'A' ? a++ : b++;
    expect(a / (a + b)).toBeGreaterThan(0.65);
    expect(b).toBeGreaterThan(0);
    // quiz i sprint nie ważą działów: nowe pytania z obu działów po równo
    const freshQs = [...Array.from({ length: 40 }, (_, i) => inT(tA, `fa${i}`, 'tf')), ...Array.from({ length: 40 }, (_, i) => inT(tB, `fb${i}`, 'tf'))];
    let qa = 0;
    let qall = 0;
    for (let n = 0; n < 200; n++)
      for (const r of pickByNeed([...freshQs, ...answered], { rep, tick: T }, 12)) {
        qall++;
        if (r.topic.id === 'A') qa++;
      }
    expect(Math.abs(qa / qall - 0.5)).toBeLessThan(0.06);
    // bez odpowiedzi oba działy po równo
    expect([...topicWeights(cards, { rep: {}, tick: T }).values()]).toEqual([1, 1]);
  });

  it('quiz: pomylone, zaległe, nowe, a na końcu najbliższe odłożone', () => {
    const items = [ref('later', 'tf'), ref('new', 'tf'), ref('weak', 'tf'), ref('due', 'tf')];
    const rep = { later: at(T + 99, true), weak: at(T - 1, false), due: at(T - 1, true) };
    expect(pickByNeed(items, { rep, tick: T }, 10).map((r) => r.item.id)).toEqual(['weak', 'due', 'new', 'later']);
  });

  it('powtórki fiszek: termin minął = do powtórki, inaczej licznik do najbliższej', () => {
    const fc = (id: string) => ref(id, 'flashcard');
    const plan = planReview([fc('a'), fc('b'), fc('n')], { rep: { a: at(T - 1, true), b: at(T + 40, true) }, tick: T });
    expect(plan.due.map((r) => r.item.id)).toEqual(['a']);
    expect(plan.fresh.map((r) => r.item.id)).toEqual(['n']);
    expect(plan.nextIn).toBe(40);
  });

  it('feed: pytanie zaraz po karcie, przypomnienie 15–25 slajdów później', () => {
    const pool = [ref('c1', 'card'), ref('q1', 'tf', 'c1'), ref('q2', 'mcq', 'c1'), ref('c2', 'card')];
    const fillers = Array.from({ length: 40 }, (_, i) => ref(`f${i}`, 'card'));
    const first = withFollowUps([], [pool[0], pool[3]], pool, { rep: {}, tick: T }, []);
    const ids = first.queue.map((r) => r.item.id);
    expect(ids[0]).toBe('c1');
    expect(['q1', 'q2']).toContain(ids[1]);
    expect(ids[2]).toBe('c2');
    expect(first.pending).toHaveLength(1);
    const remind = first.pending[0].ref.item.id;
    expect(remind).not.toBe(ids[1]);
    const next = withFollowUps(first.queue, fillers, pool, { rep: {}, tick: T }, first.pending);
    const pos = next.queue.findIndex((r, i) => i > 1 && r.item.id === remind);
    // między pytaniem (slajd 1) a przypomnieniem jest dokładnie gapFor('c1') slajdów, czyli 15–25
    expect(pos - 1 - 1).toBe(gapFor('c1'));
    expect(gapFor('c1')).toBeGreaterThanOrEqual(15);
    expect(gapFor('c1')).toBeLessThanOrEqual(25);
    expect(next.pending).toHaveLength(0);
  });

  it('feed: karta z jednym pytaniem przypomina tym samym pytaniem; karta bez pytań nic nie dokłada', () => {
    const pool = [ref('c1', 'card'), ref('q1', 'tf', 'c1'), ref('c3', 'card')];
    const r = withFollowUps([], [pool[0], pool[2]], pool, { rep: {}, tick: T }, []);
    expect(r.queue.map((x) => x.item.id)).toEqual(['c1', 'q1', 'c3']);
    expect(r.pending.map((x) => x.ref.item.id)).toEqual(['q1']);
  });

  it('feed: najpierw pytanie jeszcze nieruszone', () => {
    const pool = [ref('c1', 'card'), ref('q1', 'tf', 'c1'), ref('q2', 'tf', 'c1')];
    const rep = { q1: at(T + 300, true) };
    for (let n = 0; n < 10; n++) expect(withFollowUps([], [pool[0]], pool, { rep, tick: T }, []).queue[1].item.id).toBe('q2');
  });
});
