export function shuffle<T>(arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Przetasowane indeksy 0..n-1 — do mieszania odpowiedzi bez zmiany danych. */
export const shuffledIndices = (n: number) => shuffle(Array.from({ length: n }, (_, i) => i));
