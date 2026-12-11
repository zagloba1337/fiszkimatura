import { describe, expect, it } from 'vitest';
import { checkGap, checkOrder, parseCloze } from '../src/lib/games';
import { formatIn, previewDue, Rating, review, NEW_PER_DAY } from '../src/lib/srs';
import { planReview } from '../src/lib/review';
import { dayKey, migrate } from '../src/lib/progress';
import { multiplierFor, scoreAnswer } from '../src/lib/sprint';
import type { ItemRef } from '../src/content';

describe('luki', () => {
  it('dzieli tekst na fragmenty i luki z wariantami', () => {
    const s = parseCloze('[[Had]] I known, I [[would have helped|would\'ve helped]].');
    expect(s.filter((x) => x.kind === 'gap')).toEqual([
      { kind: 'gap', answers: ['Had'], index: 0 },
      { kind: 'gap', answers: ['would have helped', "would've helped"], index: 1 },
    ]);
    expect(s.at(-1)).toEqual({ kind: 'text', text: '.' });
  });
  it('akceptuje wielkość liter, spacje, warianty i brak polskich znaków (jako „loose”)', () => {
    expect(checkGap('  HAD ', ['Had'])).toBe('exact');
    expect(checkGap('would’ve helped', ['would have helped', "would've helped"])).toBe('exact');
    expect(checkGap('zmianie pedu', ['zmianie pędu'])).toBe('loose');
    expect(checkGap('oksymoron.', ['oksymoron'])).toBe('exact');
    expect(checkGap('', ['x'])).toBe('wrong');
    expect(checkGap('metafora', ['oksymoron'])).toBe('wrong');
  });
});

describe('kolejność', () => {
  it('porównuje po wartości, więc powtórzone słowa można zamienić miejscami', () => {
    const items = ['If', 'I', 'were', 'you,', 'I', 'would'];
    expect(checkOrder([0, 4, 2, 3, 1, 5], items)).toBe(true);
    expect(checkOrder([0, 2, 1, 3, 4, 5], items)).toBe(false);
    expect(checkOrder([0, 1], items)).toBe(false);
  });
});

describe('powtórki FSRS', () => {
  const now = new Date(2026, 11, 12, 12, 0);

  it('„Nie pamiętam” wraca szybko, „Łatwe” najpóźniej', () => {
    const p = previewDue(undefined, now);
    expect(p[Rating.Again]).toBeLessThan(p[Rating.Hard]);
    expect(p[Rating.Hard]).toBeLessThanOrEqual(p[Rating.Good]);
    expect(p[Rating.Good]).toBeLessThan(p[Rating.Easy]);
    expect(p[Rating.Again] - now.getTime()).toBeLessThan(20 * 60 * 1000);
  });

  it('kolejne dobre odpowiedzi wydłużają przerwę', () => {
    let s = review(undefined, Rating.Good, now);
    s = review(s, Rating.Good, new Date(s.due));
    const gap1 = s.due - (s.last_review ?? 0);
    s = review(s, Rating.Good, new Date(s.due));
    const gap2 = s.due - (s.last_review ?? 0);
    expect(gap2).toBeGreaterThan(gap1);
  });

  it('plan: zaległe najpierw, nowe w limicie dziennym', () => {
    const topic = { id: 't', subject: 'fizyka', title: 'T', order: 1, items: [] } as never;
    const fc = (id: string): ItemRef => ({ item: { id, type: 'flashcard' } as never, topic });
    const items = [fc('a'), fc('b'), ...Array.from({ length: 30 }, (_, i) => fc(`n${i}`))];
    const t = now.getTime();
    const srs = {
      a: { ...review(undefined, Rating.Good, now), due: t - 1000 },
      b: { ...review(undefined, Rating.Good, now), due: t + 3600_000 },
    };
    const plan = planReview(items, { srs, newCards: { [dayKey(now)]: 5 } }, now);
    expect(plan.due.map((r) => r.item.id)).toEqual(['a']);
    expect(plan.fresh).toHaveLength(NEW_PER_DAY - 5);
    expect(plan.nextDue).toBe(t + 3600_000);
  });

  it('formatuje odstępy po polsku', () => {
    expect(formatIn(10 * 60_000)).toBe('10 min');
    expect(formatIn(3 * 86_400_000)).toBe('3 dni');
    expect(formatIn(86_400_000)).toBe('1 dzień');
    expect(formatIn(21 * 86_400_000)).toBe('3 tyg.');
  });
});

describe('zapis postępu', () => {
  it('migruje wersję 1 do 2 i odrzuca śmieci', () => {
    const v2 = migrate({ version: 1, items: { x: { seen: 1, correct: 1, wrong: 0, last: 1 } }, days: { '2026-12-12': 1 } });
    expect(v2?.version).toBe(2);
    expect(v2?.srs).toEqual({});
    expect(migrate({ foo: 1 })).toBeNull();
    expect(migrate(null)).toBeNull();
  });
});

describe('sprint', () => {
  it('mnożnik rośnie co 3 trafienia, maks. ×4, pomyłka go zeruje', () => {
    expect([0, 2, 3, 6, 9, 30].map(multiplierFor)).toEqual([1, 1, 2, 3, 4, 4]);
    let g = { score: 0, streak: 0 };
    for (let i = 0; i < 4; i++) g = scoreAnswer(g, true);
    expect(g).toEqual({ score: 10 + 10 + 10 + 20, streak: 4 });
    expect(scoreAnswer(g, false)).toEqual({ score: 50, streak: 0 });
  });
});
