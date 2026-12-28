/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stepsCsv } from '../src/lib/export.ts';
import { mergeSteps, stepMonths, targetDial } from '../src/lib/step-days.ts';

test('the larger count of a day wins, whichever phone it came from', () => {
  const here = { '2026-12-25': 4000, '2026-12-26': 9000 };
  assert.deepEqual(mergeSteps(here, { '2026-12-25': 7000, '2026-12-26': 100, '2026-12-27': 50, '2026-12-24': 0 }),
    { days: { '2026-12-25': 7000, '2026-12-26': 9000, '2026-12-27': 50 }, raised: ['2026-12-25', '2026-12-27'] });
  const same = mergeSteps(here, here);
  assert.equal(same.days, here, 'nothing new means nothing to draw or send again');
  assert.deepEqual(same.raised, []);
});

test('days with steps are listed newest first, by month', () => {
  const months = stepMonths({ '2025-12-31': 3000, '2026-01-02': 6000, '2026-01-01': 5000 });
  assert.deepEqual(months.map((m) => [m.average, m.data.map((d) => [d.day, d.steps])]), [[5500, [['2026-01-02', 6000], ['2026-01-01', 5000]]], [3000, [['2025-12-31', 3000]]]]);
  assert.equal(new Date(months[0].data[1].at).getDate(), 1);
  assert.deepEqual(stepMonths({}), []);
});

test('steps can be saved as a table', () => {
  assert.deepEqual(stepsCsv({ '2026-01-02': 6000, '2026-01-01': 5000 }).slice(1).trim().split('\r\n'), ['Date,Steps', '2026-01-01,5000', '2026-01-02,6000']);
});

test('a daily target can be turned by hundreds, or typed to the step', () => {
  const { low, high, count, at, mark, read } = targetDial;
  assert.deepEqual([at(0), at(1), at(80), at(count - 1)], [low, low, 8000, high]);
  assert.deepEqual([1, low, 8000, 7777, high, 1e9].map(mark), [1, 1, 80, 78, count - 1, count - 1]);
  for (let i = 1; i < count; i++) assert.equal(mark(at(i)), i);
  assert.deepEqual(['8500', ' 7777 ', '8,500', '8.500', '12 000', '100,000', '100'].map(read), [8500, 7777, 8500, 8500, 12_000, 100_000, 100]);
  for (const wrong of ['', '0', '99', '100001', '-500', '8,50', '1,0000', '8k', '1e4', '75.5']) assert.equal(read(wrong), null, wrong);
});
