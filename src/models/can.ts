import { circle, kept, logo, Shape, type Vec } from './mesh.ts';

const [METAL, SIDE, BAND, LABEL, BARS, LINE, LOGO] = [0, 1, 2, 3, 4, 5, 6];
const R = 0.6;
/** How wide each bar is, then the gap after it, in steps. */
const bars = [2, 1, 1, 2, 1, 1, 3, 1, 1, 2, 2, 1, 1, 1, 3, 2, 1, 1, 1, 2, 2, 1, 1, 1, 2, 1, 3, 1, 1, 2, 1, 1, 2];

/** A can of something to drink, with a line of light over its barcode. */
export const can = kept(() => {
  const shape = new Shape();
  const fine = circle(72);
  shape.finish = 'metal';
  shape.turn([[-1.06, 0, 0, 0.5], [-1.06, 0.4, 0.02, 0.8], [-1.03, 0.45, 0.02], [-0.92, R, 0.06], [0.74, R, 0.06], [0.93, 0.47, 0.03], [0.95, 0.49, 0.012], [0.985, 0.49, 0.012], [0.99, 0.45, 0.01], [0.93, 0.44, 0.01, 0.6], [0.93, 0]], fine, {
    axis: 'y', cuts: [-0.9, -0.72, 0.6, 0.72], partAt: (y) => (y < -0.9 || y > 0.72 ? METAL : y < -0.72 || y > 0.6 ? BAND : SIDE),
  });
  // What you pull to open it.
  shape.part = METAL;
  shape.block([0, 0.945, 0.1], [0.11, 0.018, 0.2], 3, [12, 28]);
  shape.dot(0, 0.95, -0.03, 0, 1, 0, 0.05, 0.035);

  const on = (a: number, y: number, up: number): Vec => [Math.sin(a) * (R + up), y, Math.cos(a) * (R + up)];
  shape.finish = 'paint';
  shape.part = LABEL;
  shape.sheet(4, 24, (r, c) => on(((c / 24) * 2 - 1) * 0.72, -0.5 + (r / 4) * 0.66, 0.005), () => 1, () => LABEL);
  shape.part = BARS;
  const all = bars.reduce((sum, n) => sum + n, 0);
  let from = 0;
  bars.forEach((wide, i) => {
    if (i % 2 === 0) {
      const middle = ((from + wide / 2) / all - 0.5) * 0.72;
      shape.print([[[middle, -0.42], [middle, 0.08]]], (wide / all) * 0.36, 0.004, (x, y, up) => on(x / R, y, 0.007 + up));
    }
    from += wide;
  });
  shape.finish = 'bead';
  shape.part = LINE;
  shape.print([Array.from({ length: 25 }, (_, i) => [((i / 24) * 2 - 1) * 0.47, -0.17] as const)], 0.016, 0.02, (x, y, up) => on(x / R, y, 0.012 + up));
  // The app's logo on the other side, and a few bubbles.
  shape.finish = 'rubber';
  shape.part = LOGO;
  for (const [x, y] of logo) {
    const a = Math.PI + (x * 0.15) / R;
    shape.dot(Math.sin(a) * R, -0.08 + y * 0.15, Math.cos(a) * R, Math.sin(a), 0, Math.cos(a), 0.062, 0.02);
  }
  for (const [a, y, r] of [[1.15, 0.38, 0.06], [1.45, 0.1, 0.045], [1.75, 0.42, 0.04], [1.3, -0.35, 0.05], [-1.2, 0.3, 0.055], [-1.55, 0.05, 0.04], [-1.35, -0.4, 0.06], [-1.8, -0.2, 0.045], [0, 0.4, 0.055], [0.35, 0.34, 0.035], [-0.32, 0.45, 0.04]]) {
    shape.dot(Math.sin(a) * R, y, Math.cos(a) * R, Math.sin(a), 0, Math.cos(a), r, 0.014);
  }
  return shape.done('can');
});

export const canPaint = (side: string, band: string, line: string) => [
  { color: '#DCE1E7' }, { color: side, glow: 1.15 }, { color: band, glow: 1.1 }, { color: '#FFFFFF' }, { color: '#111318' }, { color: line, fill: 1 }, { color: '#FFFFFF' },
];
