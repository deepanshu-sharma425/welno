// Trophies, worked out from what someone has logged, so there's nothing extra to save or send. Pure, so they can be tested in Node.
import type { FoodEntry } from './nutrition';
import { recordsOverTime, streakTimes } from './records.ts';
import type { StepDays } from './step-days.ts';
import { dayKey, gymWeek, liftedIn, type Session } from './training.ts';

export const prizes = ['streak', 'workouts', 'lifted', 'records', 'hours', 'energy', 'steps', 'food', 'crown'] as const;
export type Prize = (typeof prizes)[number];

/** Each kind has six levels, in these. */
export const metals = [
  { name: 'Bronze', color: '#CF8450' }, { name: 'Silver', color: '#B4BCC6' }, { name: 'Gold', color: '#F2BE4A' },
  { name: 'Emerald', color: '#35C26B' }, { name: 'Sapphire', color: '#4C93FF' }, { name: 'Diamond', color: '#D9F3FF' },
] as const;

/** What each level takes. The last kind counts the levels won in the others. */
export const levels: Record<Prize, readonly number[]> = {
  streak: [2, 4, 8, 12, 26, 52], workouts: [1, 10, 25, 50, 100, 250], lifted: [1, 10, 50, 100, 500, 1000], records: [1, 10, 25, 50, 100, 250],
  hours: [1, 10, 25, 50, 100, 250], energy: [1000, 5000, 10_000, 25_000, 50_000, 100_000], steps: [1, 7, 30, 100, 200, 365], food: [1, 7, 30, 100, 200, 365],
  crown: [3, 8, 15, 24, 35, 48],
};
/** All the levels there are to win. */
export const ALL = prizes.length * metals.length;
/** Steps that make a day count. */
const STEPS = 10_000;
/** A thousand kilos, or a US ton for whoever lifts in pounds. */
export const tonIn = (units: 'Metric' | 'Imperial') => (units === 'Metric' ? 1000 : 907.18474);

export type Standing = { /** What counts towards the next level, in the same unit as the levels. */ have: number; /** When each level so far was won. */ won: number[] };
export type Standings = Record<Prize, Standing>;
export type Logged = {
  sessions: Session[]; steps: StepDays; food: Record<string, FoodEntry[]>;
  /** Training days a week that keep the streak going. */
  days: number;
  /** When a streak first reached each number of weeks, from before the number of days was changed. */
  kept?: number[];
  units: 'Metric' | 'Imperial';
};

type Gain = { at: number; by: number };
/** Adds things up in the order they happened, and says when each level was reached. */
function reach(goals: readonly number[], gains: Gain[]): Standing {
  const won: number[] = [];
  let have = 0;
  for (const { at, by } of gains) {
    have += by;
    // Many small numbers can add up to a hair less than they should.
    while (won.length < goals.length && have >= goals[won.length] - 1e-6) won.push(at);
  }
  return { have, won };
}
const noon = (day: string) => new Date(`${day}T12:00`).getTime();

/** A streak won with another number of training days still counts, and so does the time it was won. */
export const bestStreak = (sessions: Session[], days: number, kept: number[] = []) => {
  const now = streakTimes(sessions, days);
  return Array.from({ length: Math.max(kept.length, now.length) }, (_, i) => kept[i] ?? now[i]);
};

/** Where someone stands with every kind of trophy. What a workout won carries the time that workout started. */
export function standings({ sessions, steps, food, days, kept, units }: Logged, now: Date): Standings {
  const today = dayKey(now);
  const done = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  const each = (by: (s: Session) => number) => done.map((s) => ({ at: s.startedAt, by: by(s) }));
  const daily = (list: string[]) => list.filter((day) => day <= today).sort().map((day) => ({ at: noon(day), by: 1 }));
  const weeks = bestStreak(sessions, days, kept);
  const ton = tonIn(units);
  const others = {
    streak: { have: gymWeek(sessions, days, now).weeks, won: levels.streak.filter((n) => n <= weeks.length).map((n) => weeks[n - 1]) },
    workouts: reach(levels.workouts, each(() => 1)),
    lifted: reach(levels.lifted, each((s) => liftedIn(s.exercises) / ton)),
    records: reach(levels.records, recordsOverTime(done)),
    hours: reach(levels.hours, each((s) => s.seconds / 3600)),
    energy: reach(levels.energy, each((s) => s.kcal)),
    steps: reach(levels.steps, daily(Object.keys(steps).filter((day) => steps[day] >= STEPS))),
    food: reach(levels.food, daily(Object.keys(food).filter((day) => food[day].length))),
  };
  const wins = Object.values(others).flatMap((s) => s.won).sort((a, b) => a - b);
  return { ...others, crown: reach(levels.crown, wins.map((at) => ({ at, by: 1 }))) };
}

/** The level someone is working on, and how much of it they have, from 0 to 1. It's only 1 once every level is won. */
export function nextLevel(kind: Prize, { have, won }: Standing) {
  const goals = levels[kind];
  if (won.length === goals.length) return { level: goals.length - 1, to: goals[goals.length - 1], share: 1 };
  return { level: won.length, to: goals[won.length], share: Math.min(have / goals[won.length], 0.99) };
}

export type Win = { kind: Prize; level: number; at: number };
/** Everything won so far, newest first. */
export const wins = (all: Standings): Win[] =>
  prizes.flatMap((kind) => all[kind].won.map((at, level) => ({ kind, level, at }))).sort((a, b) => b.at - a.at || b.level - a.level);
/** What one workout won. */
export const wonIn = (all: Standings, s: Session) => highest(wins(all).filter((w) => w.at === s.startedAt));
/** With two levels of a kind won at once, only the higher one is news. */
const highest = (list: Win[]) => prizes.flatMap((kind) => list.filter((w) => w.kind === kind).sort((a, b) => b.level - a.level).slice(0, 1));

/** How many levels of each kind this device has shown to its owner. */
export type Shown = Partial<Record<Prize, number>>;
export const allShown = (all: Standings): Shown => Object.fromEntries(prizes.map((kind) => [kind, all[kind].won.length]));
/** What was won and not shown yet. */
export const fresh = (all: Standings, shown: Shown): Win[] => highest(wins(all).filter((w) => w.level >= (shown[w.kind] ?? 0)));
/** What came in from another device was shown there. Anything won here that hasn't been shown yet still will be. */
export const shownElsewhere = (shown: Shown, before: Standings, after: Standings): Shown =>
  Object.fromEntries(prizes.map((kind) => [kind, (shown[kind] ?? 0) + Math.max(after[kind].won.length - before[kind].won.length, 0)]));

// Words
type Units = Logged['units'];
const things: Record<Prize, [title: string, thing: string, one: string, many: string]> = {
  streak: ['Streak', 'flame', 'week', 'weeks'], workouts: ['Workouts', 'kettlebell', 'workout', 'workouts'], lifted: ['Lifted', 'cup', 'tonne', 'tonnes'],
  records: ['Records', 'star', 'record', 'records'], hours: ['Hours', 'stopwatch', 'hour', 'hours'], energy: ['Calories', 'bolt', 'kcal', 'kcal'],
  steps: ['Steps', 'mountain', 'day', 'days'], food: ['Food log', 'apple', 'day', 'days'], crown: ['All-rounder', 'crown', 'trophy', 'trophies'],
};
const number = (n: number) => n.toLocaleString('en', { maximumFractionDigits: 1 });
/** Rounded down, so it never looks done before it is. */
const down = (n: number) => Math.floor(n * 10 + 1e-6) / 10;
export const titleOf = (kind: Prize) => things[kind][0];
/** What a trophy is called, such as "Silver flame". */
export const nameOf = (kind: Prize, level: number) => `${metals[level].name} ${things[kind][1]}`;
const unit = (kind: Prize, n: number, units: Units) => {
  const word = things[kind][n === 1 ? 2 : 3];
  return kind === 'lifted' && units === 'Imperial' ? word.replace('tonne', 'ton') : word;
};
/** Such as "5 of 8 weeks". */
export const progressText = (kind: Prize, have: number, to: number, units: Units) => `${number(down(Math.min(have, to)))} of ${number(to)} ${unit(kind, to, units)}`;
/** The same for a small space, such as "3.2k of 5k". */
export const shortText = (have: number, to: number) => [Math.min(have, to), to].map((n) => (n < 1000 ? number(n < 100 ? down(n) : Math.floor(n)) : `${down(n / 1000)}k`)).join(' of ');

/** What someone did for a level. */
export function feat(kind: Prize, n: number, units: Units): string {
  const first = { workouts: 'Your first workout', records: 'Your first personal record', hours: 'Your first hour of training', steps: 'Your first day with 10,000 steps', food: 'Your first day of logging food' };
  if (n === 1 && kind in first) return first[kind as keyof typeof first];
  const amount = `${number(n)} ${unit(kind, n, units)}`;
  const after: Record<Prize, string> = { streak: 'in a row', workouts: 'finished', lifted: 'lifted', records: 'broken', hours: 'of training', energy: 'burned', steps: 'with 10,000 steps', food: 'of food logged', crown: 'won' };
  return `${amount} ${after[kind]}`;
}
/** What there is to do for a level. */
export function task(kind: Prize, n: number, units: Units, days: number): string {
  const [amount, one] = [`${number(n)} ${unit(kind, n, units)}`, n === 1];
  switch (kind) {
    case 'streak': return `Train ${days === 1 ? 'once' : `${days} days`} a week for ${amount} in a row.`;
    case 'workouts': return one ? 'Finish your first workout.' : `Finish ${amount}.`;
    case 'lifted': return `Lift ${amount} in all. That’s ${units === 'Metric' ? `${number(n * 1000)} kg` : `${number(n * 2000)} lb`}.`;
    case 'records': return one ? 'Break your first personal record.' : `Break ${number(n)} personal records.`;
    case 'hours': return one ? 'Train for an hour in all.' : `Train for ${amount} in all.`;
    case 'energy': return `Burn ${amount} in your workouts.`;
    case 'steps': return one ? 'Walk 10,000 steps in a day.' : `Walk 10,000 steps on ${amount}.`;
    case 'food': return one ? 'Log what you eat for a day.' : `Log what you eat on ${amount}.`;
    case 'crown': return `Win ${number(n)} of the other trophies.`;
  }
}
