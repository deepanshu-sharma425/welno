// When to add weight. Pure, so it can be tested in Node.
import type { ExerciseLog, Part, Target } from './training.ts';

/** The same part for a different time: the speed and slope stay, so the distance changes. */
export function withTime(p: Part, seconds: number): Part {
  if (!p.km || !p.seconds) return { ...p, seconds };
  return { ...p, seconds, km: (p.km * seconds) / p.seconds };
}

export type Step = { kind: 'weight' | 'reps' | 'time'; by: number };

/** Every set was done with nothing left, so the same again is hard enough. */
export const spent = (last: ExerciseLog) => last.sets.length > 0 && last.sets.every((s) => s.rir === 0);
/** Reps left in the hardest set, once at least half of the sets say. */
function spare({ sets }: ExerciseLog) {
  const said = sets.flatMap((s) => s.rir ?? []);
  return said.length * 2 >= sets.length && said.length ? Math.min(...said) : 0;
}
const EASY = 3;
/** Below this, two steps up at once is too big a jump. */
const HEAVY = 40;

/**
 * Double progression: once every planned set reached the target reps, do a little more next time, and twice as much when there
 * were plenty of reps to spare. Returns null when last time fell short or took everything, so the same numbers are worth repeating.
 */
export function nextStep(last: ExerciseLog): Step | null {
  const { sets: planned, reps, seconds } = last.target;
  if (last.kind !== 'reps' || last.target.easy || last.sets.length < planned || spent(last)) return null;
  // The first part of each set is the set itself; the rest are drops.
  const main = last.sets.map((s) => s.parts[0]);
  if (seconds > 0) return main.every((p) => p.seconds >= seconds) ? { kind: 'time', by: 15 } : null;
  if (reps <= 0 || !main.every((p) => p.reps >= reps)) return null;
  const steps = spare(last) >= EASY ? 2 : 1;
  if (main.every((p) => p.kg > 0)) return { kind: 'weight', by: 2.5 * (main.every((p) => p.kg >= HEAVY) ? steps : 1) };
  return main.every((p) => p.kg === 0) ? { kind: 'reps', by: steps } : null;
}

/** How an exercise went against its plan, in words. */
export function outcome({ target, sets }: ExerciseLog): string {
  if (!sets.length) return 'skipped';
  const short = sets.flatMap(({ parts: [p] }, i) => {
    const by = target.seconds ? target.seconds - p.seconds : target.reps - p.reps;
    return by > 0 ? [`set ${i + 1} was ${by} ${target.seconds ? 'seconds' : by === 1 ? 'rep' : 'reps'} short`] : [];
  });
  if (sets.length < target.sets) short.unshift(`only ${sets.length} of ${target.sets} sets done`);
  return short.join(', ') || 'reached the target on every set';
}

/** Share of the usual weight in a lighter week. */
const LIGHTER = 0.85;
const down = (kg: number) => Math.max(2.5, Math.floor(kg / 2.5) * 2.5);

/**
 * What to try for a set, from the same set last time. Extra sets follow the last one that was done.
 * `heavier` is one plate step up in the person's own units.
 */
export function suggestPart(index: number, target: Part & Pick<Target, 'wave' | 'easy'>, last: ExerciseLog | null, heavier = (kg: number) => kg + 2.5): Part {
  const before = last?.sets[Math.min(index, last.sets.length - 1)]?.parts[0];
  if (!last || !before) return { reps: target.reps, kg: target.kg, seconds: target.seconds };
  if (target.seconds > 0) {
    if (!before.seconds) return { reps: 0, kg: 0, seconds: target.seconds };
    return { ...withTime(before, before.seconds + (target.easy ? 0 : (nextStep(last)?.by ?? 0))), reps: 0, kg: 0 };
  }
  // The plan now asks for more reps than last time, so the same weight would be too much. Keep the effort equal (Epley).
  const max = before.kg * (1 + Math.min(before.reps, 12) / 30);
  const more = before.kg > 0 && target.reps > last.target.reps && last.target.reps > 0;
  const even = more ? Math.min(before.kg, max / (1 + target.reps / 30)) : before.kg;
  if (target.easy) return { reps: target.reps, kg: before.kg > 0 ? Math.min(before.kg, down(even * LIGHTER)) : 0, seconds: 0 };
  if (more) return { reps: target.reps, kg: Math.min(before.kg, down(even)), seconds: 0 };
  const step = nextStep(last);
  const up = step?.kind === 'weight' ? (step.by > 2.5 ? heavier(heavier(before.kg)) : heavier(before.kg)) : before.kg;
  // The plan now asks for fewer reps, to make room for more weight. By the same rule, but never a big jump.
  if (before.kg > 0 && target.wave && target.reps < last.target.reps && before.reps >= last.target.reps) {
    return { reps: target.reps, kg: Math.max(up, Math.min(down(max / (1 + target.reps / 30)), down(before.kg * 1.1))), seconds: 0 };
  }
  return {
    kg: up,
    reps: step?.kind === 'reps' ? before.reps + step.by : target.reps,
    seconds: 0,
  };
}
