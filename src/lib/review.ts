import type { ItemRef } from '../content';
import type { ProgressState } from './progress';
import { shuffle } from './random';

/** Ile nowych fiszek na jedno wejście w powtórki. */
export const NEW_PER_SESSION = 20;

export interface ReviewPlan {
  /** fiszki z minionym terminem (najpierw te, które ostatnio szły źle) */
  due: ItemRef[];
  /** nowe fiszki na tę sesję */
  fresh: ItemRef[];
  /** za ile przewinięć wypada najbliższa powtórka (null = nic nie czeka) */
  nextIn: number | null;
}

export function planReview(items: ItemRef[], p: Pick<ProgressState, 'rep' | 'tick'>): ReviewPlan {
  const weak: ItemRef[] = [];
  const due: ItemRef[] = [];
  const unseen: ItemRef[] = [];
  let nextIn: number | null = null;
  for (const r of items) {
    if (r.item.type !== 'flashcard') continue;
    const s = p.rep[r.item.id];
    if (!s) unseen.push(r);
    else if (s.due <= p.tick) (s.ok ? due : weak).push(r);
    else nextIn = Math.min(nextIn ?? Infinity, s.due - p.tick);
  }
  return { due: [...shuffle(weak), ...shuffle(due)], fresh: shuffle(unseen).slice(0, NEW_PER_SESSION), nextIn };
}
