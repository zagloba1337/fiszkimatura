/** Punktacja sprintu: 10 pkt za trafienie × mnożnik serii (co 3 trafienia z rzędu +1, maks. ×4). */
export const SPRINT_SECONDS = 60;

export const multiplierFor = (streak: number) => Math.min(4, 1 + Math.floor(streak / 3));

export function scoreAnswer(state: { score: number; streak: number }, correct: boolean) {
  if (!correct) return { score: state.score, streak: 0 };
  return { score: state.score + 10 * multiplierFor(state.streak), streak: state.streak + 1 };
}
