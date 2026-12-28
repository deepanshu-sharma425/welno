import { circle, kept, Shape, type Vec } from './mesh.ts';
import { BRIGHT, levelAt, stand, TRIM } from './stand.ts';

const [POINTS, LOW, BAND] = [6, -0.42, -0.14];
const [COLUMNS, ROWS] = [POINTS * 16, 12];
/** How far it is from the middle at a height, and how high it comes on its way round. */
const wide = (y: number) => 0.62 + 0.12 * (y - LOW);
const edge = (a: number) => BAND + 0.12 + 0.74 * Math.abs(Math.cos((a * POINTS) / 2)) ** 2.6;
const around = (c: number) => (c / COLUMNS) * Math.PI * 2;
const soft = (v: number, by: number) => Math.sign(v) * Math.abs(v) ** by;

/** A crown on a cushion, with stones in its band. */
export const crown = kept((text: string) => {
  const shape = new Shape();
  stand(shape, text);
  const at = (a: number, y: number, out: number): Vec => [Math.sin(a) * (wide(y) + out), y, Math.cos(a) * (wide(y) + out)];
  // The outside, the inside, and a round edge along the top.
  const up = (r: number, a: number) => LOW + (edge(a) - LOW) * (r / ROWS);
  shape.sheet(ROWS, COLUMNS, (r, c) => at(around(c), up(r, around(c)), 0.018), () => 1, levelAt);
  shape.sheet(ROWS, COLUMNS, (r, c) => at(-around(c), up(r, around(c)), -0.018), (r) => 0.35 + 0.5 * (r / ROWS), levelAt);
  shape.sheet(8, COLUMNS, (r, c) => {
    const turn = (r / 8) * Math.PI * 2;
    return at(around(c), edge(around(c)) + Math.sin(turn) * 0.026, Math.cos(turn) * 0.026);
  }, () => 1, levelAt);
  const round = circle(COLUMNS / 2);
  for (const y of [LOW, BAND]) {
    shape.turn([[y - 0.035, wide(y) - 0.03, 0, 0.6], [y - 0.035, wide(y) + 0.045, 0.02], [y + 0.035, wide(y) + 0.045, 0.02], [y + 0.035, wide(y) - 0.03, 0, 0.6]], round, { axis: 'y', partAt: levelAt });
  }
  const [bead, small] = [circle(16), circle(12)];
  const ball = (a: number, y: number, radius: number, out: number, section: typeof bead, partAt: (y: number) => number) => {
    const [x, , z] = at(a, y, out);
    shape.ball(x, y, radius, section, partAt, 0, 9, z);
  };
  for (let i = 0; i < POINTS * 2; i++) {
    const a = (i / POINTS) * Math.PI;
    shape.finish = 'metal';
    if (i % 2 === 0) ball(a, edge(a) + 0.05, 0.075, 0, bead, levelAt);
    shape.finish = 'bead';
    ball(a, (LOW + BAND) / 2, i % 2 ? 0.044 : 0.068, 0.02, small, () => BRIGHT);
  }
  // Velvet inside, and a cushion under it.
  shape.finish = 'rubber';
  shape.part = TRIM;
  shape.turn([[LOW, wide(LOW) - 0.03, 0, 0.4], [0.02, wide(0) - 0.05, 0.2, 0.7], [0.2, 0.4, 0.2], [0.24, 0]], round, { axis: 'y' });
  shape.sheet(14, 48, (r, c) => {
    const [a, b] = [(c / 48) * Math.PI * 2, (0.02 + (r / 14) * 0.96 - 0.5) * Math.PI];
    const puff = Math.cos(b) ** 0.5 * 0.6;
    return [soft(Math.sin(a), 0.55) * puff, -0.67 + soft(Math.sin(b), 0.8) * 0.21, soft(Math.cos(a), 0.55) * puff];
  }, (r) => 0.4 + 0.6 * (r / 14), () => TRIM);
  return shape.done(`crown ${text}`);
});
