import { curve, kept, Shape, type Vec } from './mesh.ts';

const [HEART, LINE] = [0, 1];
const [ROWS, COLUMNS] = [30, 72];
/** Its shape seen from the front, as an angle from straight up and a distance from the middle. */
function outline(t: number): [angle: number, far: number] {
  const a = t * Math.PI * 2;
  const x = (16 * Math.sin(a) ** 3) / 16.5;
  const y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16.5 + 0.12;
  return [Math.atan2(x, y), Math.hypot(x, y)];
}
/** Round near the middle, and shaped like a heart towards the edge, or the notch would run all the way down its front. */
const far = (edge: number, out: number) => out * (0.62 + (edge - 0.62) * out ** 3);
/** It's thickest a little above the middle. */
const thick = (y: number) => 0.5 + 0.1 * y;

/** The right half of the outline, to look a distance up in. */
const half = Array.from({ length: 81 }, (_, i) => outline(i / 160));
/** How far a place on its front stands out. */
function front(x: number, y: number) {
  const angle = Math.atan2(Math.abs(x), y);
  const i = Math.min(Math.max(half.findIndex(([a]) => a >= angle), 1), half.length - 1);
  const [[a0, r0], [a1, r1]] = [half[i - 1], half[i]];
  const edge = r0 + ((r1 - r0) * (angle - a0)) / (a1 - a0 || 1);
  const wanted = Math.hypot(x, y);
  let [low, high] = [0, 1];
  for (let k = 0; k < 14; k++) {
    const middle = (low + high) / 2;
    if (far(edge, middle) < wanted) low = middle;
    else high = middle;
  }
  return Math.sqrt(1 - low ** 2.4) * thick(y);
}
const pulse = [[-0.68, 0], [-0.46, 0], [-0.32, 0.01], [-0.24, 0.1], [-0.15, -0.02], [-0.07, -0.27], [0.05, 0.4], [0.17, -0.17], [0.26, 0.01], [0.42, 0], [0.68, 0]];

/** A heart with its beat drawn across it. */
export const heart = kept(() => {
  const shape = new Shape();
  shape.size = 1.14;
  shape.sheet(ROWS, COLUMNS, (r, c): Vec => {
    const a = (0.004 + (r / ROWS) * 0.992) * Math.PI;
    const [angle, edge] = outline(c / COLUMNS);
    const out = far(edge, Math.sin(a) ** (2 / 2.4));
    const y = Math.cos(angle) * out;
    return [Math.sin(angle) * out, y, Math.cos(a) * thick(y)];
  }, () => 1, () => HEART);
  shape.finish = 'bead';
  shape.part = LINE;
  const line = Array.from({ length: 91 }, (_, i) => curve(pulse, i / 90) as [number, number]);
  for (const side of [1, -1]) shape.print([line], 0.026, 0.02, (x, y, up) => [x * side, y, (front(x, y) + up) * side]);
  return shape.done('heart');
});

export const heartPaint = [{ color: '#F0322B' }, { color: '#FFFFFF', fill: 1 }];
