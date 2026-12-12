import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from 'ts-fsrs';

/**
 * Powtórki fiszek algorytmem FSRS (ten sam co w Anki). Karta FSRS jest zapisywana
 * w localStorage — daty trzymamy jako liczby ms, żeby JSON był prosty.
 */

export interface StoredCard {
  due: number;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  learning_steps: number;
  state: State;
  last_review?: number;
}

export { Rating };
export type { Grade };

/** Ile nowych fiszek dziennie wprowadzamy — żeby powtórki nie zalały za tydzień. */
export const NEW_PER_DAY = 20;

const scheduler = fsrs(generatorParameters({ enable_fuzz: true, request_retention: 0.9 }));

function toCard(s: StoredCard | undefined, now: Date): Card {
  if (!s) return createEmptyCard(now);
  return {
    ...createEmptyCard(now),
    ...s,
    due: new Date(s.due),
    last_review: s.last_review ? new Date(s.last_review) : undefined,
  } as Card;
}

function fromCard(c: Card): StoredCard {
  return {
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduled_days,
    reps: c.reps,
    lapses: c.lapses,
    learning_steps: c.learning_steps,
    state: c.state,
    last_review: c.last_review ? new Date(c.last_review).getTime() : undefined,
  };
}

export function review(s: StoredCard | undefined, grade: Grade, now = new Date()): StoredCard {
  return fromCard(scheduler.next(toCard(s, now), now, grade).card);
}

/** Kiedy karta wróci po każdej z ocen — do podpisów pod przyciskami. */
export function previewDue(s: StoredCard | undefined, now = new Date()): Record<Grade, number> {
  const preview = scheduler.repeat(toCard(s, now), now);
  return {
    [Rating.Again]: preview[Rating.Again].card.due.getTime(),
    [Rating.Hard]: preview[Rating.Hard].card.due.getTime(),
    [Rating.Good]: preview[Rating.Good].card.due.getTime(),
    [Rating.Easy]: preview[Rating.Easy].card.due.getTime(),
  } as Record<Grade, number>;
}

export const isDue = (s: StoredCard | undefined, now = Date.now()) => !!s && s.due <= now;

/** „za 10 min”, „za 3 dni”, „za 2 mies.” */
export function formatIn(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} godz.`;
  const d = Math.round(h / 24);
  if (d < 14) return d === 1 ? '1 dzień' : `${d} dni`;
  if (d < 60) return `${Math.round(d / 7)} tyg.`;
  if (d < 365) return `${Math.round(d / 30)} mies.`;
  return `${(d / 365).toFixed(1).replace('.', ',')} r.`;
}

/** Szansa (0–1), że w tej chwili pamiętasz pozycję — krzywa zapominania FSRS. */
export function recallChance(s: StoredCard, now = Date.now()): number {
  const at = new Date(now);
  const r = scheduler.retrievability(toCard(s, at), at);
  return Number.isFinite(r) ? r : 0;
}
