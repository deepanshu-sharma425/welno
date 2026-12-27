// Builds a workout from the time, equipment and recovered muscles someone has. Only rules, and pure, so it can be tested in Node.
import { staples, type Gear } from '../data/staples.ts';
import { latestChange } from './adapt.ts';
import { nextStep, suggestPart } from './progression.ts';
import { lastTime } from './records.ts';
import {
  muscleNames, muscleStatus, restFor, setSeconds, type Exertion, type Goal, type Kind, type Muscle, type MuscleStatus, type Part, type Session, type Target,
} from './training.ts';

export type Built = Part & { name: string; sets: number };
export type Library = (name: string) => (Exertion & { equipment: string }) | undefined;
export type Wish = {
  minutes: number; gear: Gear[];
  /** Null picks whatever has recovered. */
  muscles: Muscle[] | null;
  goal: Goal;
  /** 0 takes the best fit. Other numbers mix it up, always the same way for the same number. */
  seed: number;
};

/** Muscles worth planning a session around, in the order they are trained. */
const order: Muscle[] = ['quadriceps', 'chest', 'upper-back', 'hamstring', 'deltoids', 'gluteal', 'triceps', 'biceps', 'calves', 'abs'];
export const pickable = [...order, ...(Object.keys(staples) as Muscle[]).filter((m) => !order.includes(m))];
export const READY = 0.9;
const HALFWAY = 0.5;
/** Fewer ready muscles than this makes a lopsided session, so half-recovered ones may join. */
const FEW = 3;
const PER_MUSCLE = 4;
const MOST_FOR_MUSCLE = 10;

/** What can be trained now, readiest first, and among equals whatever has waited longest. */
export function readyMuscles(status: MuscleStatus[]): Muscle[] {
  const wait = (s: MuscleStatus) => (s.since === null ? Infinity : Math.floor(s.since / 24));
  const known = order.map((m) => status.find((s) => s.muscle === m)!);
  const ready = known.filter((s) => s.recovered >= READY).sort((a, b) => (wait(a) === wait(b) ? 0 : wait(b) - wait(a)));
  const close = known.filter((s) => s.recovered < READY && s.recovered >= HALFWAY).sort((a, b) => b.recovered - a.recovered);
  return [...ready, ...close.slice(0, Math.max(FEW - ready.length, 0))].map((s) => s.muscle);
}

const START: Record<string, number> = { Barbell: 20, Dumbbell: 10, Kettlebells: 12.5, Cable: 15, Machine: 20 };

const isHold = (name: string) => /plank|side bridge/i.test(name);
/** A light weight for someone who has never done an exercise. Raises, curls and flyes with dumbbells start lightest. */
export const startWeight = (e: Exertion & { equipment: string }) => (e.equipment === 'Dumbbell' && !e.secondary.length ? 5 : (START[e.equipment] ?? 0));

function targetFor(name: string, library: Library, goal: Goal, sessions: Session[], ask?: number): Omit<Built, 'sets'> {
  const e = library(name)!;
  if (isHold(name)) return { name, reps: 0, kg: 0, seconds: 45 };
  const start = startWeight(e);
  const big = e.secondary.length > 0 && start > 0;
  const reps = ask || (goal === 'Lose fat' ? 15 : goal === 'Get stronger' ? (big ? 5 : 8) : big ? 10 : 12);
  const plan = { name, reps, kg: start, seconds: 0 };
  const last = lastTime(name, sessions)?.log;
  if (!last) return plan;
  const most = Math.max(...last.sets.map((s) => s.parts[0].reps));
  // Bodyweight can't be made lighter, so follow the reps they can do.
  if (last.sets.every((s) => s.parts[0].kg === 0)) return { ...plan, kg: 0, reps: most > 0 ? most + (nextStep(last)?.by ?? 0) : reps };
  // The same rule as the workout itself, which lightens the bar when there are more reps to do. Going up a plate is left to the workout, which knows the units.
  return { ...plan, kg: Math.max(...last.sets.map((_, i) => suggestPart(i, plan, last, (kg) => kg).kg)) };
}

/** Repeatable random numbers from 0 to 1. */
function dice(seed: number) {
  let n = (seed * 48271 + 11) % 2147483647;
  return () => (n = (n * 48271) % 2147483647) / 2147483647;
}

const usable = (muscle: Muscle, gear: Gear[]) => (staples[muscle] ?? []).filter(([, needs]) => needs.every((g) => gear.includes(g))).map(([name]) => name);
/** The last word that says what the movement is, such as "press" or "curl", so one muscle isn't given two of a kind too soon. */
const movement = (name: string) => /press|flye?s|butterfly|crossover|push-?ups?|row|pulldown|pull-?ups?|chin-up|squat|lunge|extension|curl|raise|deadlift|thrust|bridge|pushdown|dip|kickback|crunch|shrug/i.exec(name)?.[0].toLowerCase().replace(/s$/, '');

export function generate({ minutes, gear, muscles, goal, seed }: Wish, sessions: Session[], library: Library, now: number): Built[] {
  const status = muscleStatus(sessions, now);
  const tired = new Set(status.filter((s) => s.recovered < HALFWAY).map((s) => s.muscle));
  const wanted = (muscles ?? readyMuscles(status)).filter((m) => usable(m, gear).length > 0);
  const roll = dice(seed);
  const budget = minutes * 60;
  const chosen: (Built & { muscle: Muscle })[] = [];
  const cost = (b: Built, sets = b.sets) => sets * setSeconds(b, library(b.name), goal);
  const used = () => chosen.reduce((n, b) => n + cost(b), 0);
  const setsFor = (m: Muscle) => chosen.reduce((n, b) => n + (b.muscle === m ? b.sets : 0), 0);

  for (let round = 0, added = true; added && round < PER_MUSCLE; round++) {
    added = false;
    for (const muscle of wanted) {
      const mine = chosen.filter((b) => b.muscle === muscle);
      const options = usable(muscle, gear).filter((name) => !mine.some((b) => b.name === name)).map((name, i) => ({
        name,
        rank: i + (seed ? roll() * 5 : 0)
          // Weights are already known for these, so they are easier to build on.
          - (lastTime(name, sessions) ? 1.5 : 0)
          + (mine.some((b) => movement(b.name) === movement(name)) ? 4 : 0)
          // Leave alone what a helping muscle can't take yet.
          + (muscles === null && library(name)!.secondary.some((m) => tired.has(m)) ? 20 : 0),
      })).sort((a, b) => a.rank - b.rank);
      if (!options.length) continue;
      const item = { ...targetFor(options[0].name, library, goal, sessions), muscle, sets: 0 };
      const rated = round === 0 ? latestChange(muscle, sessions, now) : 0;
      const ideal = Math.min(3 + rated, MOST_FOR_MUSCLE - setsFor(muscle));
      // Two sets are still worth doing when three won't fit. One isn't worth setting up for.
      const fit = Math.min(ideal, Math.floor((budget - used()) / cost(item, 1)));
      if (fit < 2) continue;
      chosen.push({ ...item, sets: fit });
      added = true;
    }
  }
  // Spend what time is left on another set of the first exercises.
  for (const b of chosen) if (b.sets === 3 && setsFor(b.muscle) < MOST_FOR_MUSCLE && latestChange(b.muscle, sessions, now) >= 0 && used() + cost(b, 1) <= budget) b.sets++;

  // Heavy lifts come first while there's energy for them, and abs last because everything else needs them.
  const place = (b: (typeof chosen)[number]) => (b.muscle === 'abs' ? 1000 : -restFor(library(b.name)!, goal)) + pickable.indexOf(b.muscle) / 100;
  return chosen.sort((a, b) => place(a) - place(b)).map(({ muscle: _, ...b }) => b);
}

/** The next exercise for the same muscle that isn't in the workout yet, or null when there is no other. */
export function swap(items: Built[], name: string, { gear, goal }: Pick<Wish, 'gear' | 'goal'>, sessions: Session[], library: Library): Built[] | null {
  const muscle = library(name)?.primary[0];
  const list = muscle ? usable(muscle, gear) : [];
  const from = list.indexOf(name);
  const next = [...list.slice(from + 1), ...list.slice(0, Math.max(from, 0))].find((n) => !items.some((i) => i.name === n));
  return next ? items.map((i) => (i.name === name ? { ...targetFor(next, library, goal, sessions), sets: i.sets } : i)) : null;
}

const kit: Record<string, Gear | null> = {
  Bodyweight: null, Barbell: 'Barbell', 'EZ bar': 'Barbell', Dumbbell: 'Dumbbells', Cable: 'Cables', Machine: 'Machines', Kettlebells: 'Kettlebells', Bands: 'Bands',
};
const ENOUGH = 8;
type Listed = Exertion & { name: string; equipment: string; kind: Kind };

/**
 * Exercises that do the same job with the equipment someone has: well-known ones first, and among those the same movement.
 * `taken` are the ones that are in the workout already.
 */
export function alternatives(name: string, taken: string[], gear: Gear[], all: Listed[]): string[] {
  const e = all.find((x) => x.name === name);
  if (!e) return [];
  const free = (n: string) => n !== name && !taken.includes(n);
  const known = e.kind === 'reps' ? usable(e.primary[0], gear).filter(free) : [];
  const like = (n: string) => Number(movement(n) === movement(name));
  known.sort((a, b) => like(b) - like(a));
  const others = all.filter((x) => x.kind === e.kind && x.primary[0] === e.primary[0] && free(x.name) && !known.includes(x.name)
    && (x.kind === 'reps' ? x.equipment in kit && (kit[x.equipment] === null || gear.includes(kit[x.equipment]!)) : true));
  return [...known, ...others.slice(0, Math.max(ENOUGH - known.length, 0)).map((x) => x.name)];
}

/** What to ask of an exercise that stands in for another: the same sets, reps or time, with a weight that suits it. */
export function targetLike(name: string, like: Target, library: Library, goal: Goal, sessions: Session[]): Target {
  const { km: _, incline: __, planned: ___, ...plan } = like;
  if (library(name)?.kind !== 'reps') return { ...plan, reps: 0, kg: 0 };
  const { reps, kg, seconds } = targetFor(name, library, goal, sessions, like.reps || undefined);
  return { ...plan, reps, kg, seconds };
}

/** "Chest and triceps", from the muscles that get the most sets. */
export function titleFor(items: Built[], library: Library): string {
  const sets = new Map<Muscle, number>();
  for (const i of items) {
    const m = library(i.name)?.primary[0];
    if (m) sets.set(m, (sets.get(m) ?? 0) + i.sets);
  }
  if (sets.size > 4) return 'Full body';
  const names = [...sets].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([m], i) => (i ? muscleNames[m].toLowerCase() : muscleNames[m]));
  return names.join(' and ') || 'Workout';
}
