import { describe, expect, it } from 'vitest';
import { itemSchema } from '../src/content/schema';
import { renderRich } from '../src/lib/rich';
import { streakOf, dayKey } from '../src/lib/progress';

describe('schemat pozycji', () => {
  it('odrzuca mcq z odpowiedzią spoza listy', () => {
    const r = itemSchema.safeParse({ id: 'x-1', type: 'mcq', question: 'Q', options: ['a', 'b'], answer: 2, explanation: 'e' });
    expect(r.success).toBe(false);
  });
  it('odrzuca cloze bez luki', () => {
    expect(itemSchema.safeParse({ id: 'x-2', type: 'cloze', text: 'brak luki' }).success).toBe(false);
  });
  it('uzupełnia domyślny status draft', () => {
    const r = itemSchema.parse({ id: 'x-3', type: 'tf', statement: 'S', answer: true, explanation: 'e' });
    expect(r.status).toBe('draft');
  });
});

describe('renderRich', () => {
  it('escapuje HTML i renderuje wzory', () => {
    const html = renderRich('<b>x</b> i $a^2$');
    expect(html).toContain('&lt;b&gt;');
    expect(html).toContain('katex');
  });
  it('nie interpretuje gwiazdek wewnątrz wzoru jako kursywy', () => {
    expect(renderRich('$a*b*c$')).not.toContain('<em>');
  });
  it('robi akapity i listy w trybie block', () => {
    const html = renderRich('pierwszy\n\n- a\n- b', { block: true });
    expect(html).toContain('<p>pierwszy</p>');
    expect(html).toContain('<ul><li>a</li><li>b</li></ul>');
  });
});

describe('seria dni', () => {
  it('liczy kolejne dni wstecz, także gdy dziś jeszcze nic nie było', () => {
    const now = new Date(2026, 11, 12);
    const d = (offset: number) => dayKey(new Date(2026, 11, 12 - offset));
    expect(streakOf({ [d(0)]: 3, [d(1)]: 1, [d(2)]: 5 }, now)).toBe(3);
    expect(streakOf({ [d(1)]: 1, [d(2)]: 5 }, now)).toBe(2);
    expect(streakOf({ [d(2)]: 5 }, now)).toBe(0);
  });
});

describe('renderRich — wzory blokowe', () => {
  it('nie dokłada <br> wokół wzoru blokowego', () => {
    const html = renderRich('Suma:\n$$S = 1$$\nDalej tekst', { block: true });
    expect(html).not.toMatch(/<br>\s*<span class="katex-display/);
    expect(html).not.toMatch(/katex-display">[\s\S]*?<\/span><br>/);
  });
});

describe('renderRich — lista w środku akapitu', () => {
  it('rozpoznaje listę także bez pustej linii przed nią', () => {
    const html = renderRich('Rodzaje:\n- a\n- b\nKoniec', { block: true });
    expect(html).toBe('<p>Rodzaje:</p><ul><li>a</li><li>b</li></ul><p>Koniec</p>');
  });
});
