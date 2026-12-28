/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, hues, inTurn, mix, toneOf } from '../src/lib/hues.ts';

// The colours of src/theme.ts, which can't be loaded without React Native: cards, pages, text and quiet text.
const looks = { light: { surface: '#FFFFFF', bg: '#EFEFEF', ink: '#0B0B0B', muted: '#5C5C5C' }, dark: { surface: '#1A1A1A', bg: '#000000', ink: '#F4F4F4', muted: '#A3A3A3' } };
const accents = ['#F0322B', '#FF8A1F', '#F5C518', '#35C26B', '#4C93FF', '#FF6B9A'];

test('everything on a colour can be read, in light and dark', () => {
  assert.equal(Math.round(contrast('#000000', '#FFFFFF')), 21);
  for (const color of [...Object.values(hues), ...accents]) {
    for (const [name, { surface, bg, ink, muted }] of Object.entries(looks)) {
      const at = (what: string) => `${what} with ${color} in ${name}`;
      const tone = toneOf(color, { isDark: name === 'dark', surface, bg, muted });
      assert.ok(contrast('#0B0B0B', tone.fill) >= 4.5, at('black on it'));
      for (const back of [tone.tint, tone.glow]) {
        assert.ok(contrast(ink, back) >= 7, at('text'));
        assert.ok(contrast(muted, back) >= 4.5, at(`quiet text ${contrast(muted, back).toFixed(2)}`));
      }
      for (const back of [tone.tint, surface]) assert.ok(contrast(tone.ink, back) >= 3, at(`an icon ${contrast(tone.ink, back).toFixed(2)}`));
    }
  }
});

test('colours mix, and rows get one in turn', () => {
  assert.deepEqual([mix('#000000', '#FFFFFF', 0), mix('#000000', '#FFFFFF', 0.5), mix('#102030', '#FFFFFF', 1)], ['#000000', '#808080', '#ffffff']);
  assert.equal(new Set([0, 1, 2, 3, 4, 5, 6, 7].map(inTurn)).size, 8);
  assert.equal(inTurn(8), inTurn(0));
});
