import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bodyDays } from '../src/lib/readiness.ts';
import { dayKey, type Session } from '../src/lib/training.ts';
import { emptyWidget, widgetData } from '../src/lib/widget-data.ts';

const at = (text: string) => new Date(text).toISOString();
const night = (from: string, to: string, stages?: { startTime: string; endTime: string; stage: number }[]) => ({ startTime: at(from), endTime: at(to), stages });

test('sleep counts once when two apps save the same night, and belongs to the morning after', () => {
  const days = bodyDays([night('2026-12-20T23:00', '2026-12-21T06:00'), night('2026-12-20T23:30', '2026-12-21T07:00')], [], []);
  assert.deepEqual(days, { '2026-12-21': { sleep: 480 } });
});

test('time awake in the night is not sleep', () => {
  const stages = [
    { startTime: at('2026-12-20T23:00'), endTime: at('2026-12-21T02:00'), stage: 4 },
    { startTime: at('2026-12-21T02:00'), endTime: at('2026-12-21T03:00'), stage: 1 },
    { startTime: at('2026-12-21T03:00'), endTime: at('2026-12-21T06:00'), stage: 5 },
  ];
  assert.equal(bodyDays([night('2026-12-20T23:00', '2026-12-21T06:00', stages)], [], [])['2026-12-21'].sleep, 360);
});

test('sleep in two halves before and after midnight is one night', () => {
  assert.deepEqual(bodyDays([night('2026-12-20T21:00', '2026-12-20T23:00'), night('2026-12-21T01:00', '2026-12-21T06:00')], [], []), { '2026-12-21': { sleep: 420 } });
});

test('several heart readings in a day are averaged, and zeros are ignored', () => {
  const days = bodyDays([], [{ time: at('2026-12-21T06:00'), value: 60 }], [{ time: at('2026-12-21T02:00'), value: 40 }, { time: at('2026-12-21T04:00'), value: 51 }, { time: at('2026-12-21T05:00'), value: 0 }]);
  assert.deepEqual(days, { '2026-12-21': { resting: 60, hrv: 46 } });
});

const session = (startedAt: number) => ({ startedAt, seconds: 1800, planId: null, exercises: [] }) as unknown as Session;
const known = { account: {}, sessions: [] as Session[], food: {}, foodGoals: { kcal: 2000, protein: 100, carbs: 200, fat: 60 }, program: null, profile: { gymDays: 2 } };
const plans = [{ title: 'Push Day', muscles: ['chest' as const] }];

test('the widget shows this week, the next workout and today’s food', () => {
  const now = new Date(2026, 11, 23, 18); // A Wednesday.
  const monday = new Date(2026, 11, 21, 9).getTime();
  const data = widgetData({ ...known, sessions: [session(new Date(2026, 11, 23, 9).getTime()), session(monday)] }, plans, '#fff', now);
  assert.equal(data.monday, dayKey(monday));
  assert.equal(data.streak, 1);
  assert.deepEqual(data.trained, [true, false, true, false, false, false, false]);
  assert.deepEqual([data.day, data.goal, data.eaten, data.next], ['2026-12-23', 2000, 0, 'Push Day']);
});

test('the widget says nothing about anyone once they log out', () => {
  assert.deepEqual(widgetData({ ...known, account: null, sessions: [session(Date.now())] }, plans, '#fff', new Date()), emptyWidget);
});

test('the widget follows a programme', () => {
  const data = widgetData({ ...known, program: { id: 'push-pull-legs', startedAt: Date.now(), skipped: [], lighter: true } }, plans, '#fff', new Date());
  assert.notEqual(data.next, 'Push Day');
});
