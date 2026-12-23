import { describe, expect, it } from 'vitest';
import { topicsOf } from '../src/content';
import { challengePool, challengeQuestions, COUNTS, decodeChallenge, encodeChallenge, formatCode, SEED_RANGE } from '../src/lib/challenge';
import { mergeProgress } from '../src/lib/merge';
import { savedIds, type ProgressState } from '../src/lib/progress';

describe('wyzwanie', () => {
  it('kod zawiera ustawienia: przedmioty, dział, liczbę pytań i ziarno', () => {
    const topic = topicsOf('fizyka')[2];
    for (const s of [
      { subjects: ['fizyka', 'geografia'] as const, count: 10 as const },
      { subjects: ['fizyka'] as const, topicId: topic.id, count: 5 as const },
      { subjects: ['matematyka', 'polski', 'angielski', 'fizyka', 'geografia', 'biologia', 'chemia'] as const, count: 20 as const },
      { subjects: ['chemia'] as const, count: 15 as const },
    ]) {
      for (const seed of [0, 1, 33_333, SEED_RANGE - 1]) {
        const c = encodeChallenge({ ...s, subjects: [...s.subjects] }, seed);
        expect(c.code).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
        const d = decodeChallenge(c.code)!;
        expect(d.seed).toBe(seed);
        expect(d.count).toBe(s.count);
        expect([...d.subjects].sort()).toEqual([...s.subjects].sort());
        expect(d.topicId).toBe('topicId' in s ? s.topicId : undefined);
      }
    }
  });

  it('stare kody (sprzed biologii i chemii) dalej działają', () => {
    // utworzony 13.12.2026: fizyka, dział Kinematyka, 10 pytań
    const old = decodeChallenge('0891-0X3P')!;
    expect(old.subjects).toEqual(['fizyka']);
    expect(old.count).toBe(10);
    expect(old.topicId).toBe(topicsOf('fizyka')[1].id);
    expect(challengeQuestions(old)).toHaveLength(10);
  });

  it('kody z wersji 1 (biologia i chemia, przed historią i WOS) dalej działają', () => {
    const v1 = decodeChallenge('E00G-471X')!;
    expect(v1.subjects).toEqual(['biologia', 'chemia']);
    expect(v1.count).toBe(15);
    expect(v1.seed).toBe(4321);
    expect(challengeQuestions(v1)).toHaveLength(15);
  });

  it('kod można wpisać byle jak (małe litery, myślnik, O zamiast 0), a literówkę wykrywa', () => {
    const c = encodeChallenge({ subjects: ['polski'], count: 15 }, 12345);
    const typed = formatCode(c.code).toLowerCase().replace(/0/g, 'o');
    expect(decodeChallenge(` ${typed} `)?.code).toBe(c.code);
    const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    let caught = 0;
    for (let i = 0; i < 8; i++) {
      const swapped = c.code.slice(0, i) + ALPHABET[(ALPHABET.indexOf(c.code[i]) + 1) % 32] + c.code.slice(i + 1);
      if (!decodeChallenge(swapped)) caught++;
    }
    expect(caught).toBe(8);
    expect(decodeChallenge('ABC')).toBeNull();
  });

  it('ten sam kod = te same pytania i ta sama kolejność odpowiedzi; inny kod = inne pytania', () => {
    const a = encodeChallenge({ subjects: ['geografia', 'angielski'], count: 10 });
    const q1 = challengeQuestions(decodeChallenge(a.code)!);
    const q2 = challengeQuestions(decodeChallenge(a.code)!);
    expect(q1).toHaveLength(10);
    expect(q1.map((q) => q.entry.item.id + q.order.join())).toEqual(q2.map((q) => q.entry.item.id + q.order.join()));
    expect(new Set(q1.map((q) => q.entry.item.id)).size).toBe(10);
    for (const q of q1) {
      expect(q.entry.item.type).toBe('mcq');
      expect([...q.order].sort()).toEqual([0, 1, 2, 3]);
      expect(['geografia', 'angielski']).toContain(q.entry.topic.subject);
    }
    const b = encodeChallenge({ subjects: ['geografia', 'angielski'], count: 10 }, (a.seed + 1) % SEED_RANGE);
    expect(challengeQuestions(b).map((q) => q.entry.item.id)).not.toEqual(q1.map((q) => q.entry.item.id));
  });

  it('dział: tylko pytania z tego działu; mało pytań = krótsze wyzwanie', () => {
    const topic = topicsOf('matematyka').find((t) => challengePool({ subjects: ['matematyka'], topicId: t.id }).length < 20)!;
    const c = encodeChallenge({ subjects: ['matematyka'], topicId: topic.id, count: COUNTS[3] });
    const qs = challengeQuestions(c);
    expect(qs.length).toBe(challengePool(c).length);
    expect(qs.every((q) => q.entry.topic.id === topic.id)).toBe(true);
  });
});

describe('zapisane', () => {
  const base = (): ProgressState => ({ version: 2, items: {}, days: {}, rep: {}, tick: 0, srs: {}, newCards: {}, best: {} });
  it('przy łączeniu urządzeń wygrywa nowsza decyzja, także odznaczenie', () => {
    const phone = { ...base(), saved: { a: { on: false, at: 300 }, b: { on: true, at: 50 } } };
    const cloud = { ...base(), saved: { a: { on: true, at: 100 }, c: { on: true, at: 200 } } };
    const m = mergeProgress(phone, cloud);
    expect(m).toEqual(mergeProgress(cloud, phone));
    expect(savedIds(m)).toEqual(['c', 'b']);
    expect(mergeProgress(base(), base()).saved).toBeUndefined();
  });
});
