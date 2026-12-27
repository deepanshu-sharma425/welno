// Plans that run over several weeks: where someone is in one, and what each day asks for. Pure, so it can be tested in Node.
import type { Program } from '../data/programs.ts';
import { startWeight, type Library } from './generate.ts';
import type { Session, Target } from './training.ts';

/** The programme someone is following. */
export type ActiveProgram = {
  id: string; startedAt: number;
  /** Days that were passed over, as "week:day" counted from 0. */
  skipped: string[];
  /** Makes every fourth week a lighter one. */
  lighter: boolean;
};
export type Cell = { state: 'done' | 'skipped' | 'open'; sessionId?: string };
export type Place = { week: number; day: number };

const LIGHT_EVERY = 4;
/** The last week is never a light one, because that's when the work pays off. */
export const isLightWeek = (p: Program, week: number, lighter: boolean) => lighter && (week + 1) % LIGHT_EVERY === 0 && week + 1 < p.weeks;

/** The day that a plan id stands for, or null when it isn't a programme's. */
export const dayOfPlan = (planId: string | null) => {
  const [, id, day] = /^p:([\w-]+):(\d+)$/.exec(planId ?? '') ?? [];
  return id ? { id, day: Number(day) } : null;
};
export const planIdOf = (p: Program, day: number) => `p:${p.id}:${day}`;

/** What was done and skipped, week by week, and what comes next. Days may be done in any order. */
export function progressOf(p: Program, { startedAt, skipped }: ActiveProgram, sessions: Session[]) {
  const weeks: Cell[][] = Array.from({ length: p.weeks }, (_, w) => p.days.map((_, d) => ({ state: skipped.includes(`${w}:${d}`) ? 'skipped' : 'open' })));
  p.days.forEach((_, d) => {
    const mine = sessions.filter((s) => s.startedAt >= startedAt && s.planId === planIdOf(p, d)).sort((a, b) => a.startedAt - b.startedAt);
    const open = weeks.map((w) => w[d]).filter((c) => c.state === 'open');
    mine.slice(0, open.length).forEach((s, i) => Object.assign(open[i], { state: 'done', sessionId: s.id }));
  });
  let next: Place | null = null;
  weeks.forEach((w, week) => w.forEach((c, day) => {
    if (c.state === 'open') next ??= { week, day };
  }));
  const all = weeks.flat();
  return { weeks, next: next as Place | null, done: all.filter((c) => c.state === 'done').length, left: all.filter((c) => c.state === 'open').length, total: all.length };
}

/** One day of a programme as a routine. Weights are light starting points; real ones come from what was lifted before. */
export function dayPlan(p: Program, { week, day }: Place, lighter: boolean, library: Library) {
  const { title, items } = p.days[day];
  const easy = isLightWeek(p, week, lighter);
  const wave = p.waves?.[Math.min(week, p.waves.length - 1)];
  return {
    id: planIdOf(p, day), title, summary: `${p.title}, week ${week + 1} of ${p.weeks}`,
    // Marked as the person's own so that the general goal doesn't change its reps.
    custom: true,
    items: items.map(({ name, sets, reps, seconds = 0, main, link }): Target & { name: string } => {
      const [n, r] = main && wave ? wave : [sets, reps];
      const e = library(name);
      return {
        name, sets: easy ? Math.max(1, Math.round(n * 0.6)) : n, reps: r, seconds, kg: e && !seconds ? startWeight(e) : 0,
        ...(link && { link }), ...(main && wave && { wave: true }), ...(easy && { easy }),
      };
    }),
  };
}
