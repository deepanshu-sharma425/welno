/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bodyNumber, bodyScale } from '../src/lib/scale.ts';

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
