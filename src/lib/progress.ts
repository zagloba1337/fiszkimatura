import { useSyncExternalStore } from 'react';
import { review, Rating, type Grade, type StoredCard } from './srs';

/**
 * Postęp trzymany lokalnie w przeglądarce (localStorage): statystyki pozycji, dni nauki,
 * stan powtórek FSRS i rekordy sprintu. Przy kilku tysiącach pozycji to wciąż ~setki kB.
 */

export interface ItemStat {
  seen: number;
  correct: number;
  wrong: number;
  /** ostatnia interakcja, ms od epoki */
  last: number;
  /** wynik ostatniej odpowiedzi (brak = jeszcze bez odpowiedzi) */
  lastOk?: boolean;
}

export interface ProgressState {
  version: 2;
  items: Record<string, ItemStat>;
  /** liczba odpowiedzi w danym dniu, klucz YYYY-MM-DD (czas lokalny) */
  days: Record<string, number>;
  /** stan pamięci FSRS każdej pozycji, na którą odpowiadałeś (fiszki, quizy, minigry, sprint) */
  srs: Record<string, StoredCard>;
  /** ile nowych fiszek wprowadzono danego dnia */
  newCards: Record<string, number>;
  /** najlepsze wyniki sprintu, klucz = zakres */
  best: Record<string, number>;
  /** przedmioty wybrane w profilu (brak = wszystkie); `at` rozstrzyga przy łączeniu urządzeń */
  subjects?: SubjectChoice;
}

export interface SubjectChoice {
  ids: string[];
  at: number;
}

const KEY = 'fiszkimatura:progress';
const EMPTY: ProgressState = { version: 2, items: {}, days: {}, srs: {}, newCards: {}, best: {} };

/** Przyjmuje zapis w wersji 1 lub 2 (np. z importu) i zwraca wersję 2; null = śmieci. */
export function migrate(raw: unknown): ProgressState | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<Omit<ProgressState, 'version'>> & { version?: number };
  if ((p.version !== 1 && p.version !== 2) || typeof p.items !== 'object' || typeof p.days !== 'object') return null;
  return {
    version: 2,
    items: p.items ?? {},
    days: p.days ?? {},
    srs: p.srs ?? {},
    newCards: p.newCards ?? {},
    best: p.best ?? {},
    ...(validChoice(p.subjects) ? { subjects: p.subjects } : {}),
  };
}

function validChoice(v: unknown): v is SubjectChoice {
  const c = v as SubjectChoice | undefined;
  return !!c && Array.isArray(c.ids) && c.ids.every((x) => typeof x === 'string') && typeof c.at === 'number';
}

function read(): ProgressState {
  try {
    const raw = localStorage.getItem(KEY);
    return (raw && migrate(JSON.parse(raw))) || EMPTY;
  } catch {
    return EMPTY;
  }
}

let state: ProgressState = typeof localStorage === 'undefined' ? EMPTY : read();
const listeners = new Set<() => void>();

function commit(next: ProgressState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* pełny lub zablokowany storage — postęp zostaje w pamięci sesji */
  }
  listeners.forEach((l) => l());
}

export const getProgress = () => state;

/** Podmiana całego stanu (synchronizacja z kontem). */
export const setProgress = (next: ProgressState) => commit(next);

/** Nasłuch zmian postępu poza Reactem (wysyłka na konto). */
export function subscribeProgress(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function dayKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function withStat(s: ProgressState, id: string, patch: (st: ItemStat) => ItemStat, countsAsAnswer: boolean): ProgressState {
  const prev = s.items[id] ?? { seen: 0, correct: 0, wrong: 0, last: 0 };
  const today = dayKey();
  return {
    ...s,
    items: { ...s.items, [id]: { ...patch(prev), last: Date.now() } },
    days: countsAsAnswer ? { ...s.days, [today]: (s.days[today] ?? 0) + 1 } : s.days,
  };
}

const answerPatch = (correct: boolean) => (s: ItemStat) => ({
  ...s,
  seen: s.seen + 1,
  correct: s.correct + (correct ? 1 : 0),
  wrong: s.wrong + (correct ? 0 : 1),
  lastOk: correct,
});

export const markSeen = (id: string) => commit(withStat(state, id, (s) => ({ ...s, seen: s.seen + 1 }), false));

/**
 * Odpowiedź w dowolnym trybie (feed, quiz, minigra, sprint) aktualizuje statystyki i pamięć FSRS
 * tej pozycji: trafienie = „dobrze”, pomyłka = „nie pamiętam”. Z tego korzysta algorytm feedu.
 */
export function recordAnswer(id: string, correct: boolean, now = new Date()) {
  const next = withStat(state, id, answerPatch(correct), true);
  commit({ ...next, srs: { ...next.srs, [id]: review(state.srs[id], correct ? Rating.Good : Rating.Again, now) } });
}

/** Ocena fiszki: aktualizuje harmonogram FSRS i statystyki. „Trudne” liczy się jako trafienie. */
export function gradeCard(id: string, grade: Grade, now = new Date()) {
  const isNew = !state.srs[id];
  const today = dayKey(now);
  const next = withStat(state, id, answerPatch(grade !== Rating.Again), true);
  commit({
    ...next,
    srs: { ...next.srs, [id]: review(state.srs[id], grade, now) },
    newCards: isNew ? { ...next.newCards, [today]: (next.newCards[today] ?? 0) + 1 } : next.newCards,
  });
}

/** Wybór przedmiotów w profilu (co najmniej jeden). */
export function setSubjects(ids: string[]) {
  if (ids.length === 0) return;
  commit({ ...state, subjects: { ids: [...ids], at: Date.now() } });
}

/** Zapisuje wynik sprintu; zwraca true, jeśli to nowy rekord. */
export function saveBest(key: string, score: number): boolean {
  if (score <= (state.best[key] ?? 0)) return false;
  commit({ ...state, best: { ...state.best, [key]: score } });
  return true;
}

/** Seria: liczba kolejnych dni z co najmniej jedną odpowiedzią, licząc od dziś (albo od wczoraj). */
export function streakOf(days: Record<string, number>, now = new Date()): number {
  const d = new Date(now);
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (days[dayKey(d)]) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export function useProgress(): ProgressState {
  return useSyncExternalStore(subscribeProgress, () => state);
}

export function exportProgress(): string {
  return JSON.stringify(state);
}

export function importProgress(json: string): boolean {
  try {
    const parsed = migrate(JSON.parse(json));
    if (!parsed) return false;
    commit(parsed);
    return true;
  } catch {
    return false;
  }
}

export function resetProgress() {
  commit(EMPTY);
}
