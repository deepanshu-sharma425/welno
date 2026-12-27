/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { historyOf, latest, lengthIn } from '../src/lib/body.ts';
import { bodyCsv, foodCsv, workoutsCsv } from '../src/lib/export.ts';
import { normalFor, readiness, type BodyDay } from '../src/lib/readiness.ts';
import type { Session } from '../src/lib/training.ts';

test('measurements keep cm, show inches and count change from the first reading', () => {
  const all = { '2026-01-01': { waist: 90, arm: 33 }, '2026-02-01': { waist: 86.5 }, '2026-01-15': { waist: 88 } };
  assert.deepEqual(historyOf(all, 'waist').map((x) => x.cm), [90, 88, 86.5]);
  assert.deepEqual(latest(all), [
    { site: 'waist', day: '2026-02-01', cm: 86.5, change: -3.5 }, { site: 'arm', day: '2026-01-01', cm: 33, change: null },
  ]);
  const inches = lengthIn('Imperial');
  assert.equal(inches.show(inches.cm(34.5)), '34.5 in', 'what was typed comes back the same');
  assert.equal(lengthIn('Metric').show(86.54), '86.5 cm');
});

const usual: Record<string, BodyDay> = Object.fromEntries(
  Array.from({ length: 10 }, (_, i) => [`2026-03-${String(i + 1).padStart(2, '0')}`, { sleep: 450, resting: 56 + (i % 3), hrv: 48 + (i % 5) }]));
const on = (today: BodyDay) => readiness({ ...usual, '2026-03-11': today }, '2026-03-11')!;

test('readiness compares a day with what is normal for that person', () => {
  assert.equal(normalFor(usual, '2026-03-11', 'resting'), 57);
  assert.equal(normalFor(usual, '2026-03-04', 'resting'), null, 'three nights are too few');
  assert.equal(on({ sleep: 460, resting: 57, hrv: 50 }).level, 'Ready');
  assert.equal(on({ sleep: 360, resting: 58, hrv: 48 }).level, 'Normal');
  assert.equal(on({ sleep: 290, resting: 57, hrv: 50 }).level, 'Take it easy', 'a short night alone is enough');
  const ill = on({ sleep: 440, resting: 67, hrv: 28 });
  assert.equal(ill.level, 'Take it easy');
  assert.ok(ill.notes.some((n) => n.includes('10 beats above')) && ill.notes.some((n) => n.includes('variability')));
});

test('readiness uses what there is and stays quiet without data', () => {
  assert.equal(readiness({}, '2026-03-11'), null);
  assert.equal(readiness({ '2026-03-11': { resting: 80 } }, '2026-03-11'), null, 'one heart rate means nothing without a normal');
  assert.deepEqual(readiness({ '2026-03-11': { sleep: 480 } }, '2026-03-11'), { score: 100, level: 'Ready', notes: ['You slept 8 h 0 min.'] });
  const worst = on({ sleep: 60, resting: 120, hrv: 1 });
  assert.ok(worst.score >= 0 && worst.score <= 20);
});

test('exports have one row per set and are safe to open in a spreadsheet', () => {
  const s: Session = {
    id: '1', planId: null, title: 'Push, heavy "day"', category: 'Strength', plannedMinutes: null, startedAt: new Date(2026, 2, 5, 18).getTime(), seconds: 60, effort: 8, kcal: 120, note: '=1+1',
    exercises: [{
      name: 'Bench', kind: 'reps', primary: ['chest'], secondary: [], target: { sets: 1, reps: 8, kg: 60, seconds: 0 },
      sets: [{ parts: [{ reps: 8, kg: 62.5, seconds: 0 }, { reps: 6, kg: 50, seconds: 0 }], rir: 1 }],
    }],
  };
  const lines = workoutsCsv([s]).trim().split('\r\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[1], `2026-03-05,"Push, heavy ""day""",Bench,1,,8,62.5,,,,1,8,120,'=1+1`);
  assert.equal(lines[2].split(',').slice(3).join(), "Bench,1,1,6,50,,,,,8,120,'=1+1");
  const food = foodCsv({ '2026-03-05': [{ id: 'a', meal: 'Lunch', count: 2, portion: { label: 'katori', grams: 150 }, food: { name: 'Dal, cooked', kcal: 100, protein: 6, carbs: 15, fat: 2, portions: [] } }] });
  assert.equal(food.trim().split('\r\n')[1], '2026-03-05,Lunch,"Dal, cooked",300,300,18,45,6');
  const body = bodyCsv({ '2026-03-01': 80 }, { '2026-03-02': { waist: 88 } }).trim().split('\r\n');
  assert.deepEqual(body.slice(1), ['2026-03-01,80,,,,,,,', '2026-03-02,,88,,,,,,']);
});
