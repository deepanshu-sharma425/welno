/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCoachNote, validTarget } from '../src/lib/validation.ts';

test('invalid new or cached AI notes cannot break the workout summary', () => {
  for (const note of [null, {}, { summary: 'ok' }, { summary: 'ok', next: 'bad' }, { summary: ' ', next: [] }, { summary: 'ok', next: [{}] }]) {
    assert.equal(isCoachNote(note), false);
  }
  assert.ok(isCoachNote({ summary: 'Done', next: ['Rest'] }));
});

test('invalid weight targets are ignored while complete progress data survives', () => {
  for (const target of [null, 66, {}, { kg: 66 }, { kg: -5, from: 71 }, { kg: 66, from: NaN }]) {
    assert.equal(validTarget(target), null);
  }
  assert.deepEqual(validTarget({ kg: 66, from: 71 }), { kg: 66, from: 71 });
});
