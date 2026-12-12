import { describe, expect, it } from 'vitest';
import { checkGap, checkOrder, parseCloze } from '../src/lib/games';
import { migrate } from '../src/lib/progress';
import { multiplierFor, scoreAnswer } from '../src/lib/sprint';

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

describe('zapis postępu', () => {
  it('migruje wersję 1 do 2 i odrzuca śmieci', () => {
    const v2 = migrate({ version: 1, items: { x: { seen: 1, correct: 1, wrong: 0, last: 1 } }, days: { '2026-12-12': 1 } });
    expect(v2?.version).toBe(2);
    expect(v2?.srs).toEqual({});
    expect(v2?.rep).toEqual({});
    expect(v2?.tick).toBe(0);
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
