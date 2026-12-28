/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bodyNumber, bodyScale, liftNumber, nextLift, readLift } from '../src/lib/scale.ts';

test('every mark is a tenth and finds its way back', () => {
  for (const units of ['Metric', 'Imperial'] as const) {
    const scale = bodyScale(units);
    assert.equal(scale.at(0), scale.low);
    assert.equal(scale.at(scale.count - 1), scale.high);
    for (let i = 0; i < scale.count; i++) {
      assert.equal(scale.mark(scale.kgAt(i)), i);
      assert.equal(bodyNumber(units, scale.kgAt(i)), String(scale.at(i)));
      assert.ok(String(scale.at(i)).length <= 5, `${scale.at(i)} has stray decimals`);
    }
  }
});

test('a weight can be typed exactly', () => {
  const kg = bodyScale('Metric');
  assert.equal(kg.read('72.35'), 72.35);
  assert.equal(kg.read(' 72,4 '), 72.4);
  assert.equal(kg.read('72.'), 72);
  assert.equal(kg.read('72.349'), 72.35);
  assert.equal(kg.read('30'), 30);
  assert.equal(kg.read('250'), 250);
  const lb = bodyScale('Imperial');
  assert.equal(bodyNumber('Imperial', lb.read('160.3')!), '160.3');
  assert.equal(bodyNumber('Imperial', lb.read('550')!), '550');
});

test('anything that isn’t a weight on the scale is refused', () => {
  const { read } = bodyScale('Metric');
  for (const text of ['', ' ', '.', '7', '29.9', '250.1', '1000', '-70', '7e1', '70kg', '7.2.5', '70 5', 'abc']) assert.equal(read(text), null, text);
  // A target can't go below the lightest weight offered.
  assert.equal(bodyScale('Metric', 56.2).low, 57);
  assert.equal(bodyScale('Metric', 56.2).read('56.9'), null);
  assert.equal(bodyScale('Imperial', 56.2).low, 124);
  assert.equal(bodyScale('Imperial', 56.2).read('123.9'), null);
});

test('weights off the dial sit at its ends', () => {
  const scale = bodyScale('Metric');
  assert.equal(scale.mark(10), 0);
  assert.equal(scale.mark(400), scale.count - 1);
  assert.equal(bodyNumber('Metric', 71.23), '71.23');
  assert.equal(bodyNumber('Metric', 0.1 + 0.2), '0.3');
});

test('a lift can be typed exactly, in kilos or pounds, and comes back the same', () => {
  for (const [text, kg] of [['12', 12], ['7.25', 7.25], ['7,25', 7.25], ['.5', 0.5], ['0', 0], ['1000', 1000], ['61.255', 61.26]] as const) assert.equal(readLift('Metric', text), kg, text);
  for (const text of ['', '-5', '1000.01', '12kg', '1e2', '1.2.3', 'body']) assert.equal(readLift('Metric', text), null, text);
  for (const n of [12, 27.5, 1.25, 45, 315, 2200]) {
    const kg = readLift('Imperial', String(n))!;
    assert.equal(liftNumber('Imperial', kg), n);
    // The server keeps the sets of a workout under way as short numbers.
    assert.equal(liftNumber('Imperial', Math.fround(kg)), n);
  }
  assert.equal(readLift('Imperial', '2201'), null);
  // Entered in one unit and read in the other.
  assert.deepEqual([20, 32.5, 100].map((kg) => liftNumber('Imperial', kg)), [44, 72, 220]);
  assert.equal(liftNumber('Metric', readLift('Imperial', '45')!), 20.4);
});

test('the next weight up or down follows the number', () => {
  const steps = (units: 'Metric' | 'Imperial', n: number) => ([-1, 1] as const).map((d) => liftNumber(units, nextLift(units, readLift(units, String(n))!, d)));
  assert.deepEqual(steps('Metric', 20), [17.5, 22.5]);
  assert.deepEqual(steps('Metric', 0), [0, 2.5]);
  assert.deepEqual(steps('Metric', 12), [10, 14], 'dumbbells in twos');
  assert.deepEqual(steps('Metric', 7), [6, 8]);
  assert.deepEqual(steps('Metric', 1), [0, 2]);
  assert.deepEqual(steps('Metric', 61.25), [60, 62.5]);
  assert.deepEqual(steps('Imperial', 45), [40, 50]);
  assert.deepEqual(steps('Imperial', 27.5), [25, 30]);
  assert.deepEqual(steps('Imperial', 12), [10, 15]);
  // A plan written in kilos lands on whole steps too.
  assert.equal(liftNumber('Imperial', nextLift('Imperial', 20, 1)), 45);
  // Up and down again ends where it began, all the way along.
  for (let kg = 0; kg < 200; kg += 2.5) assert.equal(nextLift('Metric', nextLift('Metric', kg, 1), -1), kg);
});
