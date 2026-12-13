import type { ItemStat, ProgressState, SavedMark } from './progress';
import type { Sched } from './schedule';
import type { StoredCard } from './srs';

/**
 * Łączy dwa zapisy postępu (np. z tego urządzenia i z konta w chmurze) bez utraty danych.
 * Dla każdej pozycji wygrywa zapis z późniejszą interakcją; liczniki dzienne i rekordy biorą
 * większą wartość. Operacja jest przemienna i idempotentna, więc wielokrotna synchronizacja
 * z kilku urządzeń niczego nie podwaja.
 */
export function mergeProgress(a: ProgressState, b: ProgressState): ProgressState {
  return {
    version: 2,
    items: pickNewer(a.items, b.items, (s: ItemStat) => s.last),
    rep: pickNewer(a.rep ?? {}, b.rep ?? {}, (s: Sched) => s.last),
    tick: Math.max(a.tick ?? 0, b.tick ?? 0),
    srs: pickNewer(a.srs, b.srs, (s: StoredCard) => s.last_review ?? 0),
    days: maxOf(a.days, b.days),
    newCards: maxOf(a.newCards, b.newCards),
    best: maxOf(a.best, b.best),
    ...newerChoice(a, b),
    ...(a.saved || b.saved ? { saved: pickNewer(a.saved ?? {}, b.saved ?? {}, (m: SavedMark) => m.at) } : {}),
  };
}

function newerChoice(a: ProgressState, b: ProgressState): Pick<ProgressState, 'subjects'> {
  const x = a.subjects, y = b.subjects;
  if (!x) return y ? { subjects: y } : {};
  if (!y) return { subjects: x };
  // przy remisie czasu wygrywa „większy” zapis, żeby wynik nie zależał od kolejności argumentów
  if (x.at !== y.at) return { subjects: x.at > y.at ? x : y };
  return { subjects: x.ids.join() >= y.ids.join() ? x : y };
}

function pickNewer<T>(a: Record<string, T>, b: Record<string, T>, time: (v: T) => number): Record<string, T> {
  const out: Record<string, T> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const mine = out[k];
    if (!mine || time(v) > time(mine)) out[k] = v;
  }
  return out;
}

function maxOf(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

/** Czy zapis zawiera jakąkolwiek naukę (do decyzji, czy jest co łączyć/wysyłać). */
export const hasAnyProgress = (p: ProgressState) =>
  Object.keys(p.items).length > 0 || Object.keys(p.days).length > 0 || Object.keys(p.saved ?? {}).length > 0;
