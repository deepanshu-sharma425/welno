import { circle, kept, Shape } from './mesh.ts';

/** Three rings around each other, outermost first. */
const rings = [1.3, 1.055, 0.81];
const [BEAD, APART] = [0.07, 0.171];
const counts = rings.map((r) => Math.floor((2 * Math.PI * r) / APART));

/** How many of a number of dots light up. The first one does as soon as there is any progress, the last one only when it's complete. */
export const lit = (progress: number, count: number) =>
  progress <= 0 ? 0 : progress >= 1 ? count : Math.min(Math.max(Math.round(progress * count), 1), count - 1);

/** Each ring in its colour, filled as far as its progress from 0 to 1. */
export const beadPaint = (all: { progress: number; color: string }[]) => all.map(({ progress, color }, i) => ({ color, fill: lit(progress, counts[i]) / counts[i] }));

/** Rings of beads that light up clockwise from the top. Part n is the nth ring. */
export const beads = kept(() => {
  const shape = new Shape();
  shape.finish = 'bead';
  const round = circle(12);
  rings.forEach((radius, ring) => {
    for (let k = 0; k < counts[ring]; k++) {
      const a = (k / counts[ring]) * Math.PI * 2;
      shape.ball(Math.sin(a) * radius, Math.cos(a) * radius, BEAD, round, () => ring, (k + 0.5) / counts[ring], 7);
    }
  });
  return shape.done('beads');
});
