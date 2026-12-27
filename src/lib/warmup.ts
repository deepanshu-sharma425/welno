// Lighter sets that build up to the first heavy one. Pure, so it can be tested in Node.
import type { ExerciseLog } from './training.ts';

export type WarmUp = { kg: number; reps: number };

const BAR = 20;
/** Share of the working weight and how many reps, by how heavy the work is. */
const ramps: [from: number, ramp: [share: number, reps: number][]][] = [
  [80, [[0.45, 8], [0.65, 5], [0.85, 2]]], [40, [[0.5, 8], [0.75, 4]]], [15, [[0.6, 8]]],
];

/** What to lift before a working weight. `round` gives the nearest weight that can be loaded. Empty when the work is light. */
export function warmUps(kg: number, equipment: string, round = (x: number) => Math.round(x / 2.5) * 2.5): WarmUp[] {
  const ramp = ramps.find(([from]) => kg >= from)?.[1] ?? [];
  const bar = equipment === 'Barbell' ? BAR : 0;
  const steps = ramp.map(([share, reps]) => ({ kg: Math.max(round(kg * share), bar), reps }));
  // The empty bar first, once there is enough weight on it to matter.
  if (bar && kg >= 40) steps.unshift({ kg: bar, reps: 10 });
  return steps.filter((s, i) => s.kg > 0 && s.kg <= kg * 0.9 && s.kg !== steps[i - 1]?.kg);
}

/** Whether this is the first weighted exercise for its muscle, so nothing has warmed it up yet. */
export function isCold(exercises: ExerciseLog[], at: number): boolean {
  const e = exercises[at];
  if (e.kind !== 'reps' || e.target.seconds > 0) return false;
  return !exercises.slice(0, at).some((x) => x.kind === 'reps' && [...x.primary, ...x.secondary].some((m) => e.primary.includes(m)));
}
