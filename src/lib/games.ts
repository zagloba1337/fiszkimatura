/** Logika minigier, bez Reacta — łatwa do testowania. */

export type ClozeSegment = { kind: 'text'; text: string } | { kind: 'gap'; answers: string[]; index: number };

/** "Ala ma [[kota|kotka]]" → tekst + luka z akceptowanymi odpowiedziami. */
export function parseCloze(text: string): ClozeSegment[] {
  const out: ClozeSegment[] = [];
  const re = /\[\[([^\]]+)\]\]/g;
  let last = 0;
  let gap = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ kind: 'text', text: text.slice(last, m.index) });
    out.push({ kind: 'gap', answers: m[1].split('|').map((a) => a.trim()), index: gap++ });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}

const stripDiacritics = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L');

export function normalizeAnswer(s: string): string {
  return s
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[.,;:!?„”"]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** exact = zgodne; loose = zgodne po pominięciu polskich znaków; wrong = błędne. */
export type GapResult = 'exact' | 'loose' | 'wrong';

export function checkGap(input: string, answers: string[]): GapResult {
  const a = normalizeAnswer(input);
  if (!a) return 'wrong';
  if (answers.some((x) => normalizeAnswer(x) === a)) return 'exact';
  if (answers.some((x) => stripDiacritics(normalizeAnswer(x)) === stripDiacritics(a))) return 'loose';
  return 'wrong';
}

/** Kolejność jest dobra, jeśli wybrane elementy (po wartości) odpowiadają kolejności wzorcowej. */
export function checkOrder(picked: number[], items: readonly string[]): boolean {
  return picked.length === items.length && picked.every((idx, pos) => items[idx] === items[pos]);
}
