import { itemsIn, topicsOf, type ItemRef } from '../content';
import { SUBJECT_IDS, type SubjectId } from '../content/schema';

/**
 * Wyzwanie ze znajomym: N pytań ABCD z wybranych przedmiotów (albo jednego działu).
 * Kod (8 znaków) zawiera ustawienia i ziarno losowania, więc obie osoby dostają te same pytania
 * w tej samej kolejności i z tą samą kolejnością odpowiedzi, bez żadnego serwera.
 *
 * Bity kodu (40) = 35 bitów danych + 5 bitów sumy kontrolnej. Dane zaczynają się od 2 bitów wersji:
 *  - wersja 0 (pierwsze 5 przedmiotów): przedmioty 5 | dział 6 (0 = wszystkie) | liczba pytań 2 | ziarno 20,
 *  - wersja 1 (z biologią i chemią):    przedmioty 7 | dział 6 | liczba pytań 2 | ziarno 18,
 *  - wersja 2 (z historią i WOS):       przedmioty 9 | dział 6 | liczba pytań 2 | ziarno 16.
 * Nowe kody są w wersji 2; starsze (wersja 0 i 1) dalej działają.
 */
export const COUNTS = [5, 10, 15, 20] as const;

export interface ChallengeSettings {
  subjects: SubjectId[];
  /** konkretny dział (tylko przy jednym przedmiocie); brak = wszystkie działy */
  topicId?: string;
  count: (typeof COUNTS)[number];
}

export interface Challenge extends ChallengeSettings {
  seed: number;
  code: string;
}

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford: bez I, L, O, U
/** Układ bitów w danej wersji kodu: ile miejsca na maskę przedmiotów i na ziarno. */
const LAYOUT = [
  { mask: 2 ** 5, seed: 2 ** 20 },
  { mask: 2 ** 7, seed: 2 ** 18 },
  { mask: 2 ** 9, seed: 2 ** 16 },
] as const;
const VERSION = 2;
export const SEED_RANGE = LAYOUT[VERSION].seed;
const DATA_BITS = 2 ** 33; // 35 bitów danych, z czego 2 najstarsze to wersja

function checksum(digits: number[]): number {
  return digits.reduce((s, d, i) => s + d * (i + 1) * (i % 2 ? 3 : 7), 0) % 32;
}

export function encodeChallenge(s: ChallengeSettings, seed = Math.floor(Math.random() * SEED_RANGE)): Challenge {
  const L = LAYOUT[VERSION];
  const mask = s.subjects.reduce((m, id) => m | (1 << SUBJECT_IDS.indexOf(id)), 0);
  const topics = s.subjects.length === 1 ? topicsOf(s.subjects[0]) : [];
  const topic = s.topicId ? topics.findIndex((t) => t.id === s.topicId) + 1 : 0;
  let v = VERSION * DATA_BITS + ((mask * 64 + topic) * 4 + COUNTS.indexOf(s.count)) * L.seed + (seed % L.seed);
  const digits: number[] = [];
  for (let i = 0; i < 7; i++) {
    digits.unshift(v % 32);
    v = Math.floor(v / 32);
  }
  digits.push(checksum(digits));
  return { ...s, topicId: topic ? s.topicId : undefined, seed: seed % L.seed, code: digits.map((d) => ALPHABET[d]).join('') };
}

/** Kod wpisany przez człowieka: wielkie litery, bez spacji i myślników, O→0, I/L→1. */
export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

export const formatCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

export function decodeChallenge(raw: string): Challenge | null {
  const code = normalizeCode(raw);
  if (code.length !== 8) return null;
  const digits = [...code].map((c) => ALPHABET.indexOf(c));
  if (digits.some((d) => d < 0) || checksum(digits.slice(0, 7)) !== digits[7]) return null;
  let v = 0;
  for (const d of digits.slice(0, 7)) v = v * 32 + d;
  const version = Math.floor(v / DATA_BITS);
  const L = LAYOUT[version as 0 | 1 | 2];
  if (!L) return null;
  v %= DATA_BITS;
  const seed = v % L.seed;
  v = Math.floor(v / L.seed);
  const count = COUNTS[v % 4];
  v = Math.floor(v / 4);
  const topic = v % 64;
  v = Math.floor(v / 64);
  const mask = v;
  if (mask === 0 || mask >= L.mask || mask >= 2 ** SUBJECT_IDS.length) return null;
  const subjects = SUBJECT_IDS.filter((_, i) => mask & (1 << i));
  let topicId: string | undefined;
  if (topic) {
    if (subjects.length !== 1) return null;
    topicId = topicsOf(subjects[0])[topic - 1]?.id;
    if (!topicId) return null;
  }
  return { subjects, topicId, count, seed, code };
}

/** Pytania ABCD z zakresu wyzwania, w stałej kolejności (po id), żeby losowanie było powtarzalne. */
export function challengePool(s: Pick<ChallengeSettings, 'subjects' | 'topicId'>): ItemRef[] {
  const refs = s.topicId ? itemsIn({ kind: 'topic', topicId: s.topicId }) : s.subjects.flatMap((subject) => itemsIn({ kind: 'subject', subject }));
  return refs
    .filter((r) => r.item.type === 'mcq' && r.item.options.length === 4)
    .sort((a, b) => (a.item.id < b.item.id ? -1 : a.item.id > b.item.id ? 1 : 0));
}

/** Generator liczb losowych z ziarnem (mulberry32): ten sam kod = te same liczby na każdym urządzeniu. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(arr: readonly T[], rnd: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface ChallengeQuestion {
  entry: ItemRef;
  /** kolejność odpowiedzi A, B, C, D (indeksy opcji) */
  order: number[];
}

export function challengeQuestions(c: Challenge): ChallengeQuestion[] {
  const rnd = seeded(c.seed);
  return seededShuffle(challengePool(c), rnd)
    .slice(0, c.count)
    .map((entry) => ({ entry, order: seededShuffle([0, 1, 2, 3], rnd) }));
}
