/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { longestStreak, recordsOverTime, sessionRecords, streakTimes } from '../src/lib/records.ts';
import { gymWeek, type Session } from '../src/lib/training.ts';
import {
  ALL, allShown, bestStreak, feat, fresh, levels, metals, nameOf, nextLevel, prizes, progressText, shortText, shownElsewhere, standings, task, titleOf, tonIn, wins, wonIn, type Logged,
} from '../src/lib/trophies.ts';

/** 1 June 2026 is a Monday. */
const at = (day: number, hour = 12) => new Date(2026, 5, day, hour).getTime();
const now = new Date(2026, 5, 24, 18);
const session = (day: number, sets: [reps: number, kg: number][] = [[10, 50]], more: Partial<Session> = {}): Session => ({
  id: `s${day}${more.title ?? ''}`, planId: null, title: 'x', category: 'Strength', plannedMinutes: null, startedAt: at(day), seconds: 1800, effort: 7, kcal: 200,
  exercises: [{ name: 'Bench', kind: 'reps', primary: ['chest'], secondary: [], target: { sets: 1, reps: 8, kg: 0, seconds: 0 }, sets: sets.map(([reps, kg]) => ({ parts: [{ reps, kg, seconds: 0 }] })) }],
  ...more,
});
const logged = (more: Partial<Logged>): Logged => ({ sessions: [], steps: {}, food: {}, days: 1, units: 'Metric', ...more });
const eaten = [{ id: 'a', meal: 'Lunch', count: 1 }] as unknown as Logged['food'][string];

test('there are nine kinds of trophies with six levels, each harder than the one before', () => {
  assert.equal(prizes.length, 9);
  assert.equal(ALL, 54);
  for (const kind of prizes) {
    assert.equal(levels[kind].length, metals.length, kind);
    levels[kind].forEach((n, i) => i && assert.ok(n > levels[kind][i - 1], `${kind} ${n}`));
  }
  // The last crown takes every other trophy, and can be won.
  assert.equal(levels.crown.at(-1), ALL - metals.length);
});

test('someone who has just started has nothing yet', () => {
  const all = standings(logged({}), now);
  for (const kind of prizes) {
    assert.deepEqual(all[kind], { have: 0, won: [] }, kind);
    assert.deepEqual(nextLevel(kind, all[kind]), { level: 0, to: levels[kind][0], share: 0 }, kind);
  }
  assert.deepEqual(wins(all), []);
  assert.deepEqual(fresh(all, {}), []);
});

test('workouts, weight, hours and calories add up, and each level is won by the workout that reaches it', () => {
  // Half a tonne, half an hour and 200 kcal each. The list comes newest first, as the app keeps it.
  const sessions = Array.from({ length: 24 }, (_, i) => session(24 - i));
  const all = standings(logged({ sessions }), now);
  assert.deepEqual(all.workouts, { have: 24, won: [at(1), at(10)] });
  assert.deepEqual(all.lifted, { have: 12, won: [at(2), at(20)] });
  assert.deepEqual(all.hours, { have: 12, won: [at(2), at(20)] });
  assert.deepEqual(all.energy, { have: 4800, won: [at(5)] });
  assert.deepEqual(nextLevel('workouts', all.workouts), { level: 2, to: 25, share: 24 / 25 });
  assert.deepEqual(nextLevel('energy', all.energy), { level: 1, to: 5000, share: 0.96 });
  // Rounding never makes a trophy look full before it's won.
  assert.equal(nextLevel('lifted', { have: 9.9999, won: [1] }).share, 0.99);
  assert.equal(nextLevel('workouts', { have: 251, won: [1, 2, 3, 4, 5, 6] }).share, 1);
  // Small numbers that add up to just under a level in the computer's sums still reach it.
  assert.equal(standings(logged({ sessions: Array.from({ length: 10 }, (_, i) => session(i + 1, [[1, 100]])) }), now).lifted.won.length, 1);
});

test('lifting in pounds counts in US tons, so the numbers on the trophies stay the same', () => {
  const [ton, tonne] = [tonIn('Imperial'), tonIn('Metric')];
  assert.ok(Math.abs(ton * 2.20462262 - 2000) < 0.01);
  const sessions = [session(1, [[10, ton / 10]])];
  assert.deepEqual(standings(logged({ sessions, units: 'Imperial' }), now).lifted.won, [at(1)]);
  assert.deepEqual(standings(logged({ sessions }), now).lifted.won, []);
  assert.equal(tonne, 1000);
});

test('a streak is won by its longest run, on the day the week was done', () => {
  // Two days a week: weeks 1 and 2 count, week 3 has only one day so far.
  const sessions = [1, 3, 4, 9, 11, 16].map((d) => session(d));
  assert.deepEqual(streakTimes(sessions, 2), [at(3), at(11)]);
  assert.equal(longestStreak(sessions, 2), 2);
  const all = standings(logged({ sessions, days: 2 }), new Date(2026, 5, 17));
  assert.deepEqual(all.streak, { have: 2, won: [at(11)] });
  // Two workouts on one day are one day, and a broken streak starts again without losing what was won.
  assert.deepEqual(streakTimes([session(1), session(1, undefined, { title: 'again', startedAt: at(1, 18) })], 2), []);
  const later = standings(logged({ sessions, days: 2 }), new Date(2026, 6, 20));
  assert.deepEqual(later.streak, { have: 0, won: [at(11)] });
  assert.deepEqual(nextLevel('streak', later.streak), { level: 1, to: 4, share: 0 });
  assert.equal(all.streak.have, gymWeek(sessions, 2, new Date(2026, 5, 17)).weeks);
});

test('planning more training days doesn’t take a streak away', () => {
  const sessions = [1, 3, 8, 10, 15, 17].map((d) => session(d));
  const kept = bestStreak(sessions, 2);
  assert.deepEqual(kept, [at(3), at(10), at(17)]);
  assert.deepEqual(standings(logged({ sessions, days: 4 }), now).streak.won, []);
  assert.deepEqual(standings(logged({ sessions, days: 4, kept }), now).streak.won, [at(10)]);
  // A longer one still counts on from there, and the first time a number of weeks was reached is the one that stays.
  assert.deepEqual(bestStreak(sessions, 1, [at(2)]), [at(2), at(8), at(15)]);
  assert.deepEqual(bestStreak([], 3, kept), kept);
});

test('records are counted the same as on the page of each workout', () => {
  const lifts: [number, number][][] = [[[8, 60]], [[8, 60]], [[8, 62.5], [8, 65]], [[10, 65]], [[5, 60]], [[3, 80], [12, 40]], [[8, 80]]];
  const sessions = lifts.map((sets, i) => session(i + 1, sets));
  sessions[4].exercises.push({ ...sessions[4].exercises[0], name: 'Plank', sets: [{ parts: [{ reps: 0, kg: 0, seconds: 60 }] }] }, { ...sessions[4].exercises[0], name: 'Row', sets: [] });
  sessions[6].exercises.push({ ...sessions[4].exercises[0], name: 'Plank', sets: [{ parts: [{ reps: 0, kg: 0, seconds: 75 }] }] });
  const each = recordsOverTime(sessions);
  assert.deepEqual(each.map((r) => r.by), sessions.map((s) => sessionRecords(s, sessions).length));
  assert.deepEqual(each.map((r) => r.by), [0, 0, 1, 1, 0, 1, 2]);
  assert.deepEqual(standings(logged({ sessions: sessions.toReversed() }), now).records, { have: 5, won: [at(3)] });
});

test('days with 10,000 steps and days of food count once, and only up to today', () => {
  const steps = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`2026-06-${String(i + 1).padStart(2, '0')}`, i % 2 ? 9999 : 10_000]));
  const all = standings(logged({ steps, food: { '2026-06-02': eaten, '2026-06-01': [...eaten, ...eaten], '2026-06-03': [], '2026-06-30': eaten } }), now);
  assert.deepEqual(all.steps, { have: 12, won: [at(1), at(13)] });
  assert.deepEqual(all.food, { have: 2, won: [at(1)] });
});

test('the crown counts the levels won in all the others', () => {
  const sessions = Array.from({ length: 20 }, (_, i) => session(20 - i));
  const all = standings(logged({ sessions, days: 7 }), now);
  const others = wins(all).filter((w) => w.kind !== 'crown');
  assert.equal(all.crown.have, others.length);
  assert.equal(all.crown.won.length, levels.crown.filter((n) => n <= others.length).length);
  // It's won together with the one that made up the number.
  assert.equal(all.crown.won[0], others.toReversed()[2].at);
});

test('only what is new gets shown, the highest of each kind, and a workout knows what it won', () => {
  const sessions = Array.from({ length: 10 }, (_, i) => session(10 - i));
  const [before, after] = [sessions.slice(1), sessions].map((list) => standings(logged({ sessions: list, days: 7 }), now));
  assert.deepEqual(fresh(after, allShown(after)), []);
  assert.deepEqual(fresh(after, allShown(before)), [{ kind: 'workouts', level: 1, at: at(10) }]);
  assert.deepEqual(wonIn(after, sessions[0]), [{ kind: 'workouts', level: 1, at: at(10) }]);
  assert.deepEqual(wonIn(after, sessions[2]), []);
  // Two mountains at once, as when a phone hands over a month of steps, are one to celebrate.
  const steps = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`2026-06-0${i + 1}`, 12_000]));
  assert.deepEqual(fresh(standings(logged({ steps }), now), {}), [{ kind: 'steps', level: 1, at: at(7) }]);
  // The first ones ever: all that one workout won, with the crown last.
  const first = standings(logged({ sessions: [session(1, [[10, 200]], { seconds: 3600 })] }), now);
  assert.deepEqual(fresh(first, {}).map((w) => w.kind), ['workouts', 'lifted', 'hours', 'crown']);
});

test('what another device already showed isn’t shown again, but what was won here still is', () => {
  const mine = Array.from({ length: 10 }, (_, i) => session(i + 11));
  const theirs = Array.from({ length: 15 }, (_, i) => session(i + 1, undefined, { title: 'phone' }));
  const [before, after] = [mine, [...mine, ...theirs]].map((sessions) => standings(logged({ sessions }), now));
  // Nine of them had been shown when the tenth was won, a moment before the other device's workouts came in.
  const shown = allShown(standings(logged({ sessions: mine.slice(0, 9) }), now));
  assert.deepEqual([shown.workouts, before.workouts.won.length, after.workouts.won.length], [1, 2, 3]);
  const next = shownElsewhere(shown, before, after);
  assert.equal(next.workouts, 2);
  assert.deepEqual(fresh(after, next).filter((w) => w.kind === 'workouts').map((w) => w.level), [2]);
  assert.deepEqual(fresh(after, shownElsewhere(allShown(before), before, after)), []);
  // A phone that has just been logged in to has shown nothing, and doesn't start now.
  assert.deepEqual(fresh(after, shownElsewhere({}, standings(logged({}), now), after)), []);
});

test('every level has words of its own that read well', () => {
  assert.equal(nameOf('workouts', 1), 'Silver kettlebell');
  assert.equal(titleOf('crown'), 'All-rounder');
  assert.equal(progressText('streak', 5, 8, 'Metric'), '5 of 8 weeks');
  assert.equal(progressText('lifted', 9.97, 10, 'Metric'), '9.9 of 10 tonnes');
  assert.equal(progressText('lifted', 3.45, 10, 'Imperial'), '3.4 of 10 tons');
  assert.equal(progressText('energy', 3249, 5000, 'Metric'), '3,249 of 5,000 kcal');
  assert.equal(progressText('workouts', 0, 1, 'Metric'), '0 of 1 workout');
  assert.deepEqual([shortText(5, 8), shortText(9.97, 10), shortText(3249, 5000), shortText(99_990, 100_000), shortText(640.7, 1000)], ['5 of 8', '9.9 of 10', '3.2k of 5k', '99.9k of 100k', '640 of 1k']);
  assert.equal(feat('workouts', 1, 'Metric'), 'Your first workout');
  assert.equal(feat('lifted', 1, 'Imperial'), '1 ton lifted');
  assert.equal(feat('steps', 30, 'Metric'), '30 days with 10,000 steps');
  assert.equal(task('streak', 8, 'Metric', 3), 'Train 3 days a week for 8 weeks in a row.');
  assert.equal(task('streak', 2, 'Metric', 1), 'Train once a week for 2 weeks in a row.');
  assert.equal(task('lifted', 10, 'Metric', 3), 'Lift 10 tonnes in all. That’s 10,000 kg.');
  assert.equal(task('lifted', 1, 'Imperial', 3), 'Lift 1 ton in all. That’s 2,000 lb.');
  const said = prizes.flatMap((kind) => levels[kind].flatMap((n, i) => [nameOf(kind, i), feat(kind, n, 'Metric'), task(kind, n, 'Metric', 3)]));
  assert.equal(new Set(said).size, said.length);
  for (const text of said) assert.ok(!/undefined|NaN|\b1 (weeks|workouts|tonnes|records|hours|days|trophies)\b/.test(text), text);
});
