import { useSyncExternalStore } from 'react';
import { afterAnswer, afterInfoSeen, fromLegacy, infoAfterQuestion, type Sched } from './schedule';
import type { StoredCard } from './srs';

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
  /** harmonogram powtórek każdej pozycji (pytania i informacje), w przewinięciach; patrz schedule.ts */
  rep: Record<string, Sched>;
  /** licznik przewinięć (obejrzanych slajdów i odpowiedzi): „zegar” powtórek */
  tick: number;
  /** dawny zapis FSRS i limit nowych fiszek: tylko do migracji i zgodności, już nieaktualizowane */
  srs: Record<string, StoredCard>;
  newCards: Record<string, number>;
  /** najlepsze wyniki sprintu, klucz = zakres */
  best: Record<string, number>;
  /** przedmioty wybrane w profilu (brak = wszystkie); `at` rozstrzyga przy łączeniu urządzeń */
  subjects?: SubjectChoice;
  /** zapisane pozycje („zapisz” jak na TikToku); odznaczenie zostaje jako on:false, żeby przy łączeniu urządzeń nie wracało */
  saved?: Record<string, SavedMark>;
}

export interface SavedMark {
  on: boolean;
  at: number;
}

export interface SubjectChoice {
  ids: string[];
  at: number;
}

const KEY = 'fiszkimatura:progress';
const EMPTY: ProgressState = { version: 2, items: {}, days: {}, rep: {}, tick: 0, srs: {}, newCards: {}, best: {} };

/** Przyjmuje zapis w wersji 1 lub 2 (np. z importu) i zwraca wersję 2; null = śmieci. */
export function migrate(raw: unknown): ProgressState | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<Omit<ProgressState, 'version'>> & { version?: number };
  if ((p.version !== 1 && p.version !== 2) || typeof p.items !== 'object' || typeof p.days !== 'object') return null;
  return {
    version: 2,
    items: p.items ?? {},
    days: p.days ?? {},
    rep: p.rep && typeof p.rep === 'object' ? p.rep : fromLegacy(p.srs ?? {}, p.items ?? {}),
    tick: typeof p.tick === 'number' && p.tick >= 0 ? p.tick : 0,
    srs: p.srs ?? {},
    newCards: p.newCards ?? {},
    best: p.best ?? {},
    ...(validChoice(p.subjects) ? { subjects: p.subjects } : {}),
    ...(validSaved(p.saved) ? { saved: p.saved } : {}),
  };
}

function validSaved(v: unknown): v is Record<string, SavedMark> {
  if (!v || typeof v !== 'object') return false;
  return Object.values(v).every((m) => !!m && typeof (m as SavedMark).on === 'boolean' && typeof (m as SavedMark).at === 'number');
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

/** Skąd wiadomo, do której informacji należy pytanie (rejestruje to moduł treści). */
let infoOf: (id: string) => string | undefined = () => undefined;
export function setInfoResolver(fn: (id: string) => string | undefined) {
  infoOf = fn;
}

/** Jedno przewinięcie (slajd w feedzie, pytanie w quizie lub sprincie, fiszka w powtórkach). */
export function advance() {
  commit({ ...state, tick: state.tick + 1 });
}

/** Informacja (karta) obejrzana: wraca po 300–500 przewinięciach (albo po ok. 100, gdy „wisi”). Liczy się jako przewinięcie. */
export function markSeen(id: string) {
  const next = withStat(state, id, (s) => ({ ...s, seen: s.seen + 1 }), false);
  const tick = next.tick + 1;
  commit({ ...next, tick, rep: { ...next.rep, [id]: afterInfoSeen(next.rep[id], tick) } });
}

/**
 * Odpowiedź w dowolnym trybie (feed, quiz, minigra, sprint, fiszka) aktualizuje statystyki
 * i harmonogram pytania oraz jego informacji: błąd = wraca po ok. 100 przewinięciach, trafienie = po 300–500.
 */
export function recordAnswer(id: string, correct: boolean) {
  const next = withStat(state, id, answerPatch(correct), true);
  const tick = next.tick;
  const rep = { ...next.rep, [id]: afterAnswer(next.rep[id], correct, tick) };
  const info = infoOf(id);
  if (info) {
    const s = infoAfterQuestion(rep[info], correct, tick);
    if (s) rep[info] = s;
  }
  commit({ ...next, rep });
}

/** Wybór przedmiotów w profilu (co najmniej jeden). */
export function setSubjects(ids: string[]) {
  if (ids.length === 0) return;
  commit({ ...state, subjects: { ids: [...ids], at: Date.now() } });
}

/** Zapisz / odznacz pozycję (lista „Zapisane”). */
export function toggleSaved(id: string) {
  const on = !state.saved?.[id]?.on;
  commit({ ...state, saved: { ...state.saved, [id]: { on, at: Date.now() } } });
}

/** Id zapisanych pozycji, od ostatnio zapisanej. */
export const savedIds = (p: ProgressState): string[] =>
  Object.entries(p.saved ?? {})
    .filter(([, m]) => m.on)
    .sort((a, b) => b[1].at - a[1].at)
    .map(([id]) => id);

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
