// When something is worth feeling. Pure, so it can be tested in Node.
import { calorieState, type Macros } from './nutrition.ts';

/** From this gap between two ticks down to the shortest a phone can still tell apart. */
const [SLOW, FAST] = [170, 45];
/** When to tick, for ticks that come faster and faster until `ms` from now. */
export function buildUpTimes(ms: number): number[] {
  const times: number[] = [];
  for (let at = ms - FAST, gap = FAST; at >= 0 && gap <= SLOW; at -= gap) {
    times.unshift(Math.round(at));
    gap *= 1.22;
  }
  return times;
}

/** What a day's food did to its goals just now: went over the calories, or got to the protein. */
export function mealMoment(before: Macros, after: Macros, goals: Macros): 'over' | 'reached' | null {
  const over = (m: Macros) => calorieState(m.kcal, goals.kcal).over > 0;
  if (over(after)) return over(before) ? null : 'over';
  return goals.protein > 0 && Math.round(after.protein) >= goals.protein && Math.round(before.protein) < goals.protein ? 'reached' : null;
}

/** The last seconds of a rest that still get a tick, in milliseconds from `now`. */
export const lastSeconds = (until: number, now: number) => [3000, 2000, 1000].map((left) => until - left - now).filter((wait) => wait > 0);
