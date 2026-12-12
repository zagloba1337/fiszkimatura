import { describe, expect, it } from 'vitest';
import { mergeProgress } from '../src/lib/merge';
import { nickToEmail, validateNick } from '../src/lib/nick';
import type { ProgressState } from '../src/lib/progress';

const base = (): ProgressState => ({ version: 2, items: {}, days: {}, rep: {}, tick: 0, srs: {}, newCards: {}, best: {} });
const card = (t: number) => ({ due: t + 1, stability: 1, difficulty: 5, scheduled_days: 1, reps: 1, lapses: 0, learning_steps: 0, state: 2 as const, last_review: t });

describe('łączenie postępu z urządzenia i z konta', () => {
  it('bierze nowszy stan każdej pozycji i większe liczniki', () => {
    const phone = base();
    phone.items = { a: { seen: 3, correct: 3, wrong: 0, last: 200, lastOk: true }, b: { seen: 1, correct: 0, wrong: 1, last: 50 } };
    phone.srs = { a: card(200) };
    phone.days = { '2026-12-11': 4 };
    phone.best = { 'sprint:all': 120 };
    const cloud = base();
    cloud.items = { a: { seen: 1, correct: 0, wrong: 1, last: 100, lastOk: false }, c: { seen: 2, correct: 2, wrong: 0, last: 10 } };
    cloud.srs = { a: card(100), c: card(10) };
    cloud.days = { '2026-12-11': 7, '2026-12-10': 2 };
    cloud.best = { 'sprint:all': 90 };

    const m = mergeProgress(phone, cloud);
    expect(m.items.a.last).toBe(200);
    expect(Object.keys(m.items).sort()).toEqual(['a', 'b', 'c']);
    expect(m.srs.a.last_review).toBe(200);
    expect(m.days).toEqual({ '2026-12-11': 7, '2026-12-10': 2 });
    expect(m.best['sprint:all']).toBe(120);
  });

  it('harmonogram powtórek: wygrywa nowszy zapis każdej pozycji', () => {
    const phone = base();
    phone.rep = { a: { due: 900, ivl: 7, ok: true, last: 200 } };
    const cloud = base();
    cloud.rep = { a: { due: 500, ivl: 2, ok: false, last: 100 }, b: { due: 1, ivl: 3, ok: false, last: 5 } };
    const m = mergeProgress(phone, cloud);
    expect(m.rep.a.last).toBe(200);
    expect(m.rep.b.ivl).toBe(3);
  });

  it('jest przemienne i idempotentne', () => {
    const x = base();
    x.items = { a: { seen: 1, correct: 1, wrong: 0, last: 5 } };
    const y = base();
    y.items = { a: { seen: 2, correct: 1, wrong: 1, last: 9 } };
    y.days = { d: 1 };
    expect(mergeProgress(x, y)).toEqual(mergeProgress(y, x));
    const once = mergeProgress(x, y);
    expect(mergeProgress(once, y)).toEqual(once);
  });
});

describe('nick', () => {
  it('przyjmuje litery, cyfry, kropkę, myślnik i podkreślnik, 3–20 znaków', () => {
    expect(validateNick('ola_2007')).toBeNull();
    expect(validateNick('ab')).not.toBeNull();
    expect(validateNick('zażółć')).not.toBeNull();
    expect(validateNick('a'.repeat(21))).not.toBeNull();
  });
  it('wielkość liter nie ma znaczenia przy logowaniu', () => {
    expect(nickToEmail(' Ola_2007 ')).toBe(nickToEmail('ola_2007'));
  });
});

describe('wybór przedmiotów w profilu', () => {
  it('przy łączeniu wygrywa nowszy wybór, niezależnie od kolejności', () => {
    const phone = { ...base(), subjects: { ids: ['fizyka'], at: 300 } };
    const cloud = { ...base(), subjects: { ids: ['polski', 'geografia'], at: 100 } };
    expect(mergeProgress(phone, cloud).subjects).toEqual(phone.subjects);
    expect(mergeProgress(cloud, phone).subjects).toEqual(phone.subjects);
    expect(mergeProgress(base(), cloud).subjects).toEqual(cloud.subjects);
    expect(mergeProgress(base(), base()).subjects).toBeUndefined();
  });

  it('bez wyboru albo z pustym wyborem pokazuje wszystkie przedmioty', async () => {
    const { activeSubjects } = await import('../src/content');
    const { SUBJECT_IDS } = await import('../src/content/schema');
    expect(activeSubjects(undefined)).toEqual([...SUBJECT_IDS]);
    expect(activeSubjects(['nieznany'])).toEqual([...SUBJECT_IDS]);
    expect(activeSubjects(['geografia', 'fizyka'])).toEqual(['fizyka', 'geografia']);
  });
});
