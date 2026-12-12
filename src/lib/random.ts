export function shuffle<T>(arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Losowa kolejność, w której elementy o większej wadze częściej trafiają na początek
 * (losowanie bez zwracania proporcjonalne do wagi). Wagi muszą być dodatnie.
 */
export function weightedShuffle<T>(arr: readonly T[], weight: (x: T) => number, rnd: () => number = Math.random): T[] {
  return arr
    .map((x) => ({ x, key: -Math.log(1 - rnd()) / weight(x) }))
    .sort((a, b) => a.key - b.key)
    .map((e) => e.x);
}

/** Przetasowane indeksy 0..n-1 — do mieszania odpowiedzi bez zmiany danych. */
export const shuffledIndices = (n: number) => shuffle(Array.from({ length: n }, (_, i) => i));
