import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildUpTimes, lastSeconds, mealMoment } from '../src/lib/moments.ts';

test('ticks come faster and faster, and stop just before the moment they lead up to', () => {
  for (const ms of [900, 1600]) {
    const times = buildUpTimes(ms);
    const gaps = times.slice(1).map((t, i) => t - times[i]);
    assert.ok(times.length >= 6, String(times));
    assert.ok(times[0] >= 0 && times[times.length - 1] < ms);
    gaps.slice(1).forEach((gap, i) => assert.ok(gap <= gaps[i], String(gaps)));
    // The phone skips ticks that come closer together than this.
    assert.ok(Math.min(...gaps) >= 40, String(gaps));
  }
  assert.deepEqual(buildUpTimes(0), []);
});

test('a rest counts down its last three seconds, or what is left of them', () => {
  assert.deepEqual(lastSeconds(90_000, 0), [87_000, 88_000, 89_000]);
  assert.deepEqual(lastSeconds(2_500, 0), [500, 1_500]);
  assert.deepEqual(lastSeconds(0, 5_000), []);
});

test('food is felt when it goes over the calories or reaches the protein, once', () => {
  const goals = { kcal: 2000, protein: 120, carbs: 250, fat: 65 };
  const day = (kcal: number, protein: number) => ({ kcal, protein, carbs: 0, fat: 0 });
  assert.equal(mealMoment(day(1000, 50), day(1500, 90), goals), null);
  assert.equal(mealMoment(day(1000, 90), day(1500, 120), goals), 'reached');
  assert.equal(mealMoment(day(1000, 119.4), day(1500, 119.6), goals), 'reached');
  assert.equal(mealMoment(day(1500, 125), day(1700, 140), goals), null);
  assert.equal(mealMoment(day(1900, 90), day(2100, 130), goals), 'over');
  assert.equal(mealMoment(day(2100, 90), day(2300, 130), goals), null);
  // Exactly at the goal is not over it.
  assert.equal(mealMoment(day(1900, 0), day(2000, 0), goals), null);
});
