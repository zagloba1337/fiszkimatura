import { useSyncExternalStore } from 'react';

/**
 * Postęp trzymany lokalnie w przeglądarce (localStorage).
 * Etap 1 przeniesie to do IndexedDB z algorytmem powtórek FSRS — API zostaje podobne.
 */

export interface ItemStat {
  seen: number;
  correct: number;
  wrong: number;
  /** ostatnia interakcja, ms od epoki */
  last: number;
}

interface ProgressState {
  version: 1;
  items: Record<string, ItemStat>;
  /** liczba odpowiedzi w danym dniu, klucz YYYY-MM-DD (czas lokalny) */
  days: Record<string, number>;
}

const KEY = 'fiszkimatura:progress';
const EMPTY: ProgressState = { version: 1, items: {}, days: {} };

function read(): ProgressState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as ProgressState;
    return parsed?.version === 1 && parsed.items && parsed.days ? parsed : EMPTY;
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

export function dayKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function bump(id: string, patch: (s: ItemStat) => ItemStat, countsAsAnswer: boolean) {
  const prev = state.items[id] ?? { seen: 0, correct: 0, wrong: 0, last: 0 };
  const today = dayKey();
  commit({
    ...state,
    items: { ...state.items, [id]: { ...patch(prev), last: Date.now() } },
    days: countsAsAnswer ? { ...state.days, [today]: (state.days[today] ?? 0) + 1 } : state.days,
  });
}

export const markSeen = (id: string) => bump(id, (s) => ({ ...s, seen: s.seen + 1 }), false);

export const recordAnswer = (id: string, correct: boolean) =>
  bump(
    id,
    (s) => ({ ...s, seen: s.seen + 1, correct: s.correct + (correct ? 1 : 0), wrong: s.wrong + (correct ? 0 : 1) }),
    true,
  );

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
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}

export function exportProgress(): string {
  return JSON.stringify(state);
}

export function importProgress(json: string): boolean {
  try {
    const parsed = JSON.parse(json) as ProgressState;
    if (parsed?.version !== 1 || typeof parsed.items !== 'object' || typeof parsed.days !== 'object') return false;
    commit(parsed);
    return true;
  } catch {
    return false;
  }
}
