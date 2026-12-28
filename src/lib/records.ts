// Personal records, worked out from the saved workouts. Pure, so they can be tested in Node.
import { dayKey, oneRepMax, volumeKg, type ExerciseLog, type Part, type Session, type SetEntry } from './training.ts';

const DAY = 86_400_000;

export type Best = { value: number; sessionId: string; at: number };
export type ExerciseRecord = {
  name: string;
  /** Heaviest set for weighted work, most reps for bodyweight, longest hold for timed. */
  type: 'weight' | 'reps' | 'time';
  kg: number; reps: number; seconds: number;
  at: number; sessionId: string;
  /** True when it beat an earlier workout, rather than being the first try. */
  improved: boolean;
};

/** The best set of every exercise, newest record first. */
export function exerciseRecords(sessions: Session[]): ExerciseRecord[] {
  const best = new Map<string, ExerciseRecord>();
  for (const s of [...sessions].sort((a, b) => a.startedAt - b.startedAt)) {
    for (const e of s.exercises) {
      for (const { kg, reps, seconds } of e.sets.flatMap((x) => x.parts)) {
        const type = seconds > 0 ? 'time' : kg > 0 ? 'weight' : 'reps';
        if (!seconds && !reps) continue;
        const old = best.get(e.name);
        // Added weight always outranks bodyweight reps of the same exercise.
        const beats = !old || (type === 'weight' && old.type === 'reps')
          || (type === old.type && (type === 'time' ? seconds > old.seconds : type === 'reps' ? reps > old.reps
            : kg > old.kg || (kg === old.kg && reps > old.reps)));
        if (beats) {
          const again = old?.sessionId === s.id ? old.improved : old !== undefined;
          best.set(e.name, { name: e.name, type, kg, reps, seconds, at: s.startedAt, sessionId: s.id, improved: again });
        }
      }
    }
  }
  return [...best.values()].sort((a, b) => b.at - a.at || a.name.localeCompare(b.name));
}

const top = (sessions: Session[], measure: (s: Session) => number): Best | null =>
  sessions.reduce<Best | null>((best, s) => {
    const value = measure(s);
    return value > 0 && value > (best?.value ?? 0) ? { value, sessionId: s.id, at: s.startedAt } : best;
  }, null);

export const workoutRecords = (sessions: Session[]) => ({
  volume: top(sessions, (s) => volumeKg(s.exercises)),
  kcal: top(sessions, (s) => s.kcal),
  seconds: top(sessions, (s) => s.seconds),
});

/** When a streak first got to one week, to two weeks and so on. A week counts from the day it reached the target number of training days. */
export function streakTimes(sessions: Session[], target: number): number[] {
  const days = new Map<string, number>();
  for (const { startedAt } of sessions) {
    const day = dayKey(startedAt);
    days.set(day, Math.min(days.get(day) ?? Infinity, startedAt));
  }
  const weeks = new Map<number, number[]>();
  for (const [day, at] of days) {
    const [y, m, d] = day.split('-').map(Number);
    // Day numbers in UTC, so clock changes can't shift a week. Day 4 of 1970 was a Monday.
    const week = Math.floor((Date.UTC(y, m - 1, d) / DAY - 4) / 7);
    weeks.set(week, [...(weeks.get(week) ?? []), at]);
  }
  const times: number[] = [];
  let run = 0;
  let before: number | null = null;
  for (const [week, trained] of [...weeks].filter(([, list]) => list.length >= target).sort(([a], [b]) => a - b)) {
    run = before !== null && week === before + 1 ? run + 1 : 1;
    if (run > times.length) times.push(trained.sort((a, b) => a - b)[target - 1]);
    before = week;
  }
  return times;
}
/** The most weeks in a row that ever reached the target number of training days. */
export const longestStreak = (sessions: Session[], target: number) => streakTimes(sessions, target).length;

type Done = { log: ExerciseLog; at: number };
const indexes = new WeakMap<Session[], Map<string, Done[]>>();
/** Each time an exercise was done, in the order of `sessions`. The list is only read once, however many exercises ask. */
export function timesDone(name: string, sessions: Session[]): Done[] {
  let index = indexes.get(sessions);
  if (!index) {
    index = new Map();
    for (const s of sessions) {
      for (const log of s.exercises) {
        if (!log.sets.length) continue;
        const done = index.get(log.name);
        if (done) done.push({ log, at: s.startedAt });
        else index.set(log.name, [{ log, at: s.startedAt }]);
      }
    }
    indexes.set(sessions, index);
  }
  return index.get(name) ?? [];
}

/** The most recent time an exercise was actually done, passing over lighter weeks. Sessions are kept newest first. */
export function lastTime(name: string, sessions: Session[]): Done | null {
  const done = timesDone(name, sessions);
  return done.find((d) => !d.log.target.easy) ?? done[0] ?? null;
}

export type Bests = { kg: number; max: number; reps: number; seconds: number };
export type RecordKind = 'Heaviest set' | 'Best estimated max' | 'Most reps' | 'Longest hold';

export const recordText: Record<RecordKind, string> = {
  'Heaviest set': 'your heaviest set', 'Best estimated max': 'your best estimated max', 'Most reps': 'your most reps', 'Longest hold': 'your longest',
};

/** The best of an exercise so far, or null if it has never been done. */
export function bestsOf(name: string, logs: ExerciseLog[]): Bests | null {
  let bests: Bests | null = null;
  for (const e of logs) if (e.name === name) for (const p of e.sets.flatMap((s) => s.parts)) bests = withPart(bests, p);
  return bests;
}
export const bestsIn = (name: string, sessions: Session[]) => bestsOf(name, timesDone(name, sessions).map((d) => d.log));
const withPart = (b: Bests | null, p: Part): Bests => ({
  kg: Math.max(b?.kg ?? 0, p.kg), max: Math.max(b?.max ?? 0, oneRepMax(p)),
  // Reps are only a record without weight; with weight, the weight tells the story.
  reps: Math.max(b?.reps ?? 0, p.kg > 0 ? 0 : p.reps), seconds: Math.max(b?.seconds ?? 0, p.seconds),
});

/** Whether a set beats everything before it. A first ever set only sets the mark to beat. */
function recordIn(p: Part, before: Bests | null): RecordKind | null {
  if (!before) return null;
  if (p.seconds > 0) return before.seconds > 0 && p.seconds > before.seconds ? 'Longest hold' : null;
  if (p.kg > 0 && p.reps > 0) {
    if (p.kg > before.kg) return 'Heaviest set';
    return before.max > 0 && oneRepMax(p) > before.max + 0.01 ? 'Best estimated max' : null;
  }
  return before.kg === 0 && before.reps > 0 && p.reps > before.reps ? 'Most reps' : null;
}

export type SetRecord = { kind: RecordKind; part: Part };
/** For each set in turn, the record it broke. Nothing counts as a record until there is an earlier workout to beat. */
export function recordsBySet(sets: SetEntry[], earlier: Bests | null): (SetRecord | null)[] {
  let bests = earlier;
  return sets.map(({ parts }) => {
    let found: SetRecord | null = null;
    for (const part of parts) {
      const kind = recordIn(part, bests);
      if (kind) found = { kind, part };
      if (bests) bests = withPart(bests, part);
    }
    return found;
  });
}

/** The last record broken for each exercise in a workout. */
export function sessionRecords(s: Session, history: Session[]): (SetRecord & { name: string })[] {
  return s.exercises.flatMap((e) => {
    const earlier = timesDone(e.name, history).filter((d) => d.at < s.startedAt).map((d) => d.log);
    const found = recordsBySet(e.sets, bestsOf(e.name, earlier)).filter((r) => r !== null).at(-1);
    return found ? [{ name: e.name, ...found }] : [];
  });
}

/** How many records each workout broke. Give it the workouts oldest first. It reads them once, where `sessionRecords` looks back from every single one. */
export function recordsOverTime(oldestFirst: Session[]): { at: number; by: number }[] {
  const bests = new Map<string, Bests>();
  return oldestFirst.map((s) => {
    const by = s.exercises.filter((e) => recordsBySet(e.sets, bests.get(e.name) ?? null).some(Boolean)).length;
    for (const e of s.exercises) for (const p of e.sets.flatMap((x) => x.parts)) bests.set(e.name, withPart(bests.get(e.name) ?? null, p));
    return { at: s.startedAt, by };
  });
}

/** Best estimated one-rep max of each workout that included the exercise, oldest first. */
export const maxHistory = (name: string, sessions: Session[]) =>
  sessions.flatMap((s) => {
    const max = Math.max(0, ...s.exercises.filter((e) => e.name === name).flatMap((e) => e.sets.flatMap((x) => x.parts.map(oneRepMax))));
    return max > 0 ? [{ at: s.startedAt, max }] : [];
  }).sort((a, b) => a.at - b.at);
