// What sleep and the heart say about how ready someone is today, against what is normal for them. Pure, so it can be tested in Node.
import { dayKey } from './training.ts';

/** One day from the phone's health data. Sleep is the night that ended that morning, in minutes. */
export type BodyDay = { sleep?: number; /** Beats a minute at rest. */ resting?: number; /** Milliseconds between beats: higher is better rested. */ hrv?: number };
export type Readiness = { score: number; level: 'Ready' | 'Normal' | 'Take it easy'; notes: string[] };

/** Nights before a personal normal means something. */
const ENOUGH = 5;
const ENOUGH_SLEEP = 7 * 60;
const middle = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const clamp = (x: number, max: number) => Math.min(Math.max(x, 0), max);

type Span = { startTime: string; endTime: string };
export type Night = Span & { stages?: (Span & { stage: number })[] };
/** Sleeping, light, deep and REM sleep, as Health Connect numbers them. The others are time awake. */
const ASLEEP = [2, 4, 5, 6];
/** Sleep that ends after eight in the evening belongs to the night ahead. */
const EVENING = 4 * 3_600_000;

/** Readings sorted into days. Overlapping sleep from two apps counts once, and several readings in a day are averaged. */
export function bodyDays(nights: Night[], resting: { time: string; value: number }[], hrv: { time: string; value: number }[]): Record<string, BodyDay> {
  const days: Record<string, BodyDay> = {};
  const spans: Record<string, [number, number][]> = {};
  for (const n of nights) {
    const key = dayKey(new Date(n.endTime).getTime() + EVENING);
    const asleep = n.stages?.filter((s) => ASLEEP.includes(s.stage)) ?? [];
    for (const s of asleep.length ? asleep : [n]) (spans[key] ??= []).push([new Date(s.startTime).getTime(), new Date(s.endTime).getTime()]);
  }
  for (const [key, list] of Object.entries(spans)) {
    let [until, total] = [0, 0];
    for (const [from, to] of list.sort((a, b) => a[0] - b[0])) {
      total += Math.max(to - Math.max(from, until), 0);
      until = Math.max(until, to);
    }
    if (total) days[key] = { sleep: Math.round(total / 60_000) };
  }
  for (const [name, list] of [['resting', resting], ['hrv', hrv]] as const) {
    const byDay: Record<string, number[]> = {};
    for (const { time, value } of list) if (value > 0) (byDay[dayKey(new Date(time).getTime())] ??= []).push(value);
    for (const [key, xs] of Object.entries(byDay)) days[key] = { ...days[key], [name]: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) };
  }
  return days;
}

export const inHours = (minutes: number) => `${Math.floor(minutes / 60)} h ${Math.round(minutes % 60)} min`;

/** The person's own normal, from the days before this one. Null until there are enough of them. */
export function normalFor(days: Record<string, BodyDay>, day: string, key: keyof BodyDay): number | null {
  const before = Object.keys(days).filter((d) => d < day).sort().slice(-28).flatMap((d) => days[d][key] ?? []);
  return before.length >= ENOUGH ? middle(before) : null;
}

/** Null when nothing was measured for that day. */
export function readiness(days: Record<string, BodyDay>, day: string): Readiness | null {
  const today = days[day] ?? {};
  const { sleep, resting, hrv } = today;
  const notes: string[] = [];
  let lost = 0;
  let measured = 0;
  if (sleep) {
    measured++;
    // An hour short of seven costs a fifth, so five hours is a bad night for anyone.
    lost += clamp(((ENOUGH_SLEEP - sleep) / 60) * 21, 55);
    if (sleep < ENOUGH_SLEEP - 30) notes.push(`You slept ${inHours(sleep)}, less than the seven hours most adults need.`);
    else notes.push(`You slept ${inHours(sleep)}.`);
  }
  const usualHeart = normalFor(days, day, 'resting');
  if (resting && usualHeart) {
    measured++;
    const above = resting - usualHeart;
    lost += clamp((above - 2) * 5, 35);
    if (above >= 4) notes.push(`Your resting heart rate is ${Math.round(above)} beats above your normal.`);
  }
  const usualHrv = normalFor(days, day, 'hrv');
  if (hrv && usualHrv) {
    measured++;
    const below = 1 - hrv / usualHrv;
    lost += clamp((below - 0.08) * 120, 35);
    if (below >= 0.2) notes.push('Your heart rate variability is well below your normal, a sign that your body is still working on something.');
  }
  if (!measured) return null;
  const score = Math.round(100 - clamp(lost, 90));
  return { score, level: score >= 85 ? 'Ready' : score >= 60 ? 'Normal' : 'Take it easy', notes };
}

export const adviceFor: Record<Readiness['level'], string> = {
  Ready: 'A good day to push for more weight or an extra set.',
  Normal: 'Train as planned.',
  'Take it easy': 'Keep the weights you know, leave a few reps in the tank and go to bed early.',
};
