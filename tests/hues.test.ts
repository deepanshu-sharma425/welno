/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accents, blend, contrast, hues, inTurn, mix, partners, toneOf } from '../src/lib/hues.ts';

// The colours of src/theme.ts, which can't be loaded without React Native: cards, pages, dark panels, text and quiet text.
const looks = {
  light: { surface: '#FFFFFF', bg: '#EFEFEF', panel: '#0B0B0B', ink: '#0B0B0B', muted: '#5C5C5C' },
  dark: { surface: '#1A1A1A', bg: '#000000', panel: '#1A1A1A', ink: '#F4F4F4', muted: '#A3A3A3' },
};
const themes = Object.values(accents);
const pairs = [...Object.entries(hues).map(([name, color]) => [color, partners[name as keyof typeof hues]]), ...themes.map(({ from, to, near }) => [from, to ?? near ?? from])];

test('everything on a colour can be read, in light and dark, bright and soft', () => {
  assert.equal(Math.round(contrast('#000000', '#FFFFFF')), 21);
  for (const [color, partner] of pairs) {
    for (const [name, around] of Object.entries(looks)) {
      for (const level of ['bright', 'soft'] as const) {
        const { surface, ink, muted } = around;
        const tone = toneOf(color, partner, level, { isDark: name === 'dark', ...around });
        const reads = (what: string, back: string, least: number, called: string) =>
          assert.ok(contrast(what, back) >= least, `${called}, ${what} on ${back}: ${contrast(what, back).toFixed(2)} with ${color}, ${name} and ${level}`);
        // A blend is hardest to read at one of its ends or in the middle.
        for (const back of [tone.fill, tone.sweep, mix(tone.fill, tone.sweep, 0.5)]) reads('#0B0B0B', back, 4.5, 'black');
        for (const back of [tone.tint, tone.glow, tone.glowEnd, mix(tone.glow, tone.glowEnd, 0.5)]) {
          reads(ink, back, 7, 'text');
          reads(muted, back, 4.5, 'quiet text');
        }
        for (const back of [tone.tint, surface]) reads(tone.ink, back, 3, 'an icon');
        const { card } = tone;
        for (const back of [card.from, card.to, mix(card.from, card.to, 0.5)]) {
          reads(card.ink, back, 4.5, 'text on a card');
          reads(card.quiet, back, 4.5, 'quiet text on a card');
          reads(card.mark, back, 3, 'a line on a card');
        }
        reads('#FFFFFF', tone.deep, 7, 'white on a panel');
        reads('#A8A8A8', tone.deep, 4.5, 'quiet text on a panel');
        reads('#FFFFFF', tone.halo, 3, 'large white numbers on a model');
      }
    }
  }
});

test('every theme has black text on it, and one that older versions of the app know', () => {
  assert.equal(themes.length, 14);
  assert.equal(new Set(themes.map((t) => t.from)).size, 14);
  for (const { from, to, near, like } of themes) {
    for (const back of [from, to ?? mix(from, near ?? from, 0.4), mix(from, to ?? from, 0.5)]) assert.ok(contrast('#0B0B0B', back) >= 4.5, `${back}: ${contrast('#0B0B0B', back).toFixed(2)}`);
    assert.ok(['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Pink'].includes(like));
  }
  // The first six keep their names and stand for themselves.
  for (const name of ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Pink'] as const) assert.equal(accents[name].like, name);
});

test('colours mix, and rows get one in turn', () => {
  assert.deepEqual([mix('#000000', '#FFFFFF', 0), mix('#000000', '#FFFFFF', 0.5), mix('#102030', '#FFFFFF', 1)], ['#000000', '#808080', '#ffffff']);
  assert.equal(new Set([0, 1, 2, 3, 4, 5, 6, 7].map(inTurn)).size, 8);
  assert.equal(inTurn(8), inTurn(0));
  assert.deepEqual(blend('#112233', '#112233'), { backgroundColor: '#112233' });
  assert.deepEqual(blend('#112233', '#445566', '90deg'), { backgroundColor: '#112233', backgroundImage: 'linear-gradient(90deg, #112233, #445566)' });
});
