/**
 * Dawny zapis powtórek (FSRS, do wersji z grudnia 2026). Nie jest już aktualizowany:
 * zostaje w stanie tylko po to, żeby stare postępy dało się przenieść do schedule.ts.
 */
export interface StoredCard {
  due: number;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  learning_steps: number;
  state: number;
  last_review?: number;
}
