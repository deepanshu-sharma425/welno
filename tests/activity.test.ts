/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activityDays, dailyEnergy, restingKcal, walkingKcal } from '../src/lib/calories.ts';
import { weekSoFar, weightPlan } from '../src/lib/insights.ts';
import { goalChange } from '../src/lib/nutrition.ts';
import type { Session } from '../src/lib/training.ts';
import { weekTotals } from '../src/lib/trends.ts';

const profile = { kg: 80, cm: 180, sex: 'Male', born: 1996, gymDays: 4, goal: 'Get stronger', weights: { '2026-06-01': 90, '2026-06-14': 80 } } as const;
const monday = '2026-06-15';
const noon = new Date(2026, 5, 15, 12).getTime();
const run: Session = {
  id: 'run', title: 'Run', category: 'Cardio', effort: 6, kcal: 120, startedAt: noon - 3600000, seconds: 600, planId: null, plannedMinutes: null,
  exercises: [{ name: 'Running, Treadmill', kind: 'cardio', primary: ['quadriceps'], secondary: [],
    target: { reps: 0, seconds: 600, kg: 0, sets: 1 }, sets: [{ parts: [{ reps: 0, seconds: 600, kg: 0 }] }] }],
};

test('walking alone fills daily, week-to-date and past weekly calories without adding training time', () => {
  const { totals, walked } = activityDays({ [monday]: 10000, '2026-06-08': 8000, '2026-06-16': 20000 }, [], profile);
  const current = walkingKcal(10000, profile);
  const previous = walkingKcal(8000, { kg: 90, cm: 180 });
  assert.deepEqual(totals[monday], { kcal: current, minutes: 0 });
  assert.deepEqual(weekSoFar([], noon, walked).kcal, { now: current, before: previous });
  const trend = weekTotals([], noon, 5, walked);
  assert.equal(trend.now.kcal, current);
  assert.equal(trend.full.at(-1)?.kcal, previous);
});

test('a logged run only adds extra steps and never erases workout calories', () => {
  for (const steps of [0, 500, 1600, 7600]) {
    const { walked, totals } = activityDays({ [monday]: steps }, [run], profile);
    const expected = 120 + walkingKcal(Math.max(0, steps - 1600), profile);
    assert.deepEqual(totals[monday], { kcal: expected, minutes: 10 });
    assert.equal(weekTotals([run], noon, 4, walked).now.kcal, expected);
    assert.equal(weekSoFar([run], noon, walked).kcal.now, expected);
  }
  assert.equal(activityDays({}, [run], profile).totals[monday].kcal, 120);
});

test('rest accrues only as time passes and uses historic weight on finished days', () => {
  assert.deepEqual(dailyEnergy(monday, 300, profile, noon), { active: 300, rest: 890, total: 1190 });
  assert.equal(dailyEnergy(monday, 0, profile, new Date(2026, 5, 15).getTime()).total, 0);
  assert.equal(dailyEnergy('2026-06-09', 100, profile, noon).total, restingKcal({ ...profile, kg: 90 }, 2026) + 100);
});

test('a goal switch uses maintenance once, keeps manual edits on repeat selection and respects protected profiles', () => {
  assert.equal(goalChange(profile, profile.goal, 2500), null);
  assert.equal(goalChange(profile, 'Lose fat', 2500)?.kcal, 2000);
  assert.equal(goalChange(profile, 'Build muscle', 2500)?.kcal, 2750);
  assert.ok(goalChange(profile, 'Build muscle', null)!.kcal > goalChange(profile, 'Lose fat', null)!.kcal);
  for (const person of [{ ...profile, kg: 48 }, { ...profile, born: new Date().getFullYear() - 16 }]) {
    assert.ok(goalChange(person, 'Lose fat', 2500)!.kcal >= 2500);
  }
});

test('target progress handles either direction, overshooting and no target', () => {
  assert.equal(weightPlan({}, 80, null, noon).progress, 0);
  assert.equal(weightPlan({}, 85, { from: 90, kg: 80 }, noon).progress, 0.5);
  assert.equal(weightPlan({}, 72, { from: 70, kg: 78 }, noon).progress, 0.25);
  assert.equal(weightPlan({}, 79, { from: 90, kg: 80 }, noon).progress, 1);
  assert.equal(weightPlan({}, 69, { from: 70, kg: 78 }, noon).progress, 0);
});

test('a short session has the same duration and burn in Home, History and Stats', () => {
  const short = { ...run, seconds: 8, kcal: 7, startedAt: noon + 5000 };
  const { totals, walked } = activityDays({}, [short], profile);
  assert.deepEqual(totals[monday], { minutes: 1, kcal: 7 });
  assert.equal(weekSoFar([short], noon).kcal.now, 0);
  const week = weekSoFar([short], noon + 13000, walked);
  assert.equal(week.minutes.now, 1);
  assert.equal(week.kcal.now, 7);
  assert.equal(weekTotals([short], noon + 13000, 4, walked).now.minutes, 1);
});
