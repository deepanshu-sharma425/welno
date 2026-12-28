import { lit } from './beads.ts';
import { HALF, lettering } from './letters.ts';
import { circle, kept, logo, Shape, type Bend } from './mesh.ts';

const BEADS = 44;
/** How far the middle stands out, at a distance from its centre. It's a little round, so it always catches some light. */
const dome = (r: number) => 0.055 + 0.075 * (1 - (r / 0.63) ** 2);
const slope = Array.from({ length: 6 }, (_, i): [number, number, number] => [dome(i * 0.105), i * 0.105, 0.05]);

/** Gold, silver and bronze. */
export const metals = { Good: '#F2BE4A', Fair: '#B4BCC6', 'Needs work': '#CF8450' };
/** Part 0 is the metal, 1 what's on it, 2 the ribbon, 3 its stripe and 4 the beads that show the score. */
export const medalPaint = (score: number, metal: string, accent: string) => [
  { color: metal }, { color: '#FFFFFF' }, { color: accent }, { color: '#FFFFFF' }, { color: accent, fill: lit(score / 100, BEADS) / BEADS },
];

/** A medal with a score from 0 to 100 raised on it, the app's icon on the back and a ribbon to hang it from. */
export const medal = kept((score: number) => {
  const shape = new Shape();
  const wide = circle(84);
  // Lower than the middle of the picture, to leave room for the ribbon.
  shape.up = -0.38;

  // From the middle of one side over the edge to the middle of the other: a dome, a groove for the beads and a round rim.
  const half: Bend[] = [...slope, [0.055, 0.63, 0.012, 0.8], [0.09, 0.66, 0.012], [0.09, 0.7, 0.012], [0.06, 0.715, 0.01, 0.6], [0.06, 0.82, 0.01, 0.6], [0.095, 0.835, 0.014], [0.095, 0.875, 0.03], [0.05, 0.93, 0.05]];
  shape.turn([...half.map(([z, ...rest]): Bend => [-z, ...rest]), ...half.toReversed()], wide, { axis: 'z' });

  shape.part = 1;
  shape.finish = 'paint';
  const text = String(Math.round(Math.min(Math.max(score, 0), 100)));
  const { width, strokes } = lettering(text);
  const size = Math.min(0.68, 0.98 / width);
  shape.print(strokes, HALF * 1.15, 0.03, (x, y, up) => [x * size, y * size, dome(Math.hypot(x, y) * size) + up]);
  for (const [x, y] of logo) shape.ball(x * 0.165, y * 0.165, 0.07, circle(14), () => 1, 0, 8, -dome(Math.hypot(x, y) * 0.165));

  shape.part = 4;
  shape.finish = 'bead';
  const round = circle(10);
  for (const side of [1, -1]) {
    for (let k = 0; k < BEADS; k++) {
      const a = (k / BEADS) * Math.PI * 2;
      // Clockwise from the top, seen from either side.
      shape.ball(Math.sin(a) * 0.7675 * side, Math.cos(a) * 0.7675, 0.034, round, () => 4, (k + 0.5) / BEADS, 6, 0.066 * side);
    }
  }

  // The loop it hangs from, and the two ends of the ribbon that come together in it.
  shape.part = 0;
  shape.finish = 'metal';
  shape.rod(Array.from({ length: 17 }, (_, i): [number, number, number] => {
    const a = (i / 16) * Math.PI * 2;
    return [Math.sin(a) * 0.13, 1.02 + Math.cos(a) * 0.1, 0.028];
  }), circle(10), () => 0);
  shape.finish = 'rubber';
  for (const side of [1, -1]) {
    for (const [part, from, to, out] of [[2, -1, -0.3, 0], [3, -0.3, 0.3, 0.004], [2, 0.3, 1, 0]] as const) {
      for (const back of [1, -1]) {
        shape.sheet(10, 3, (r, c) => {
          const t = r / 10;
          const across = (from + ((to - from) * c) / 3) * 0.15 * back;
          return [side * (0.02 + 0.42 * t) + across, 1.07 + 0.5 * t - across * side * 0.55, 0.02 * side + 0.03 * Math.sin(t * 4) + (0.006 + out) * back];
        }, () => (back > 0 ? 1 : 0.6), () => part);
      }
    }
  }
  return shape.done(`medal ${text}`);
});
