import type { ItemRef } from '../content';
import { NEW_PER_DAY } from './srs';
import { dayKey, type ProgressState } from './progress';
import { shuffle } from './random';

export interface ReviewPlan {
  /** fiszki, których termin powtórki minął (najstarsze najpierw) */
  due: ItemRef[];
  /** nowe fiszki na dziś (w limicie dziennym) */
  fresh: ItemRef[];
  /** najbliższy termin w przyszłości — do komunikatu „wróć za…” */
  nextDue: number | null;
}

export function planReview(items: ItemRef[], p: Pick<ProgressState, 'srs' | 'newCards'>, now = new Date()): ReviewPlan {
  const t = now.getTime();
  const cards = items.filter((r) => r.item.type === 'flashcard');
  const due: ItemRef[] = [];
  const unseen: ItemRef[] = [];
  let nextDue: number | null = null;
  for (const r of cards) {
    const s = p.srs[r.item.id];
    if (!s) unseen.push(r);
    else if (s.due <= t) due.push(r);
    else nextDue = nextDue === null ? s.due : Math.min(nextDue, s.due);
  }
  due.sort((a, b) => p.srs[a.item.id].due - p.srs[b.item.id].due);
  const allowance = Math.max(0, NEW_PER_DAY - (p.newCards[dayKey(now)] ?? 0));
  return { due, fresh: shuffle(unseen).slice(0, allowance), nextDue };
}
