import { circle, kept, Shape, type Vec } from './mesh.ts';

/** Its outline from the dimple below to the dimple on top: how far out, and how high. */
const outline = [[0, -0.74], [0.13, -0.8], [0.33, -0.87], [0.6, -0.76], [0.83, -0.46], [0.95, -0.04], [0.97, 0.33], [0.83, 0.66], [0.55, 0.82], [0.29, 0.76], [0.12, 0.6], [0, 0.5]];
const [LOW, HIGH] = [-0.84, 0.76];

/** A place on that outline, as `t` goes from 0 to 1. A smooth curve through every point (Catmull-Rom). */
function along(t: number) {
  const at = t * (outline.length - 1);
  const i = Math.min(Math.floor(at), outline.length - 2);
  const f = at - i;
  const [a, b, c, d] = [outline[Math.max(i - 1, 0)], outline[i], outline[i + 1], outline[Math.min(i + 2, outline.length - 1)]];
  const curve = (j: number) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f);
  return [Math.max(curve(0), 0.003), curve(1)] as const;
}

/** Part 0 is the glass and what's in it, 1 the stem and 2 the leaf. */
export const applePaint = (full: number, color: string) => [{ color, fill: full }, { color: '#7A5434' }, { color: '#46B862' }];

/** A glass apple, with a stem and a leaf. */
export const apple = kept(() => {
  const shape = new Shape();
  const [ROWS, COLUMNS] = [44, 60];
  shape.finish = 'glass';
  shape.sheet(ROWS, COLUMNS, (r, c) => {
    const t = 0.012 + (r / ROWS) * 0.976;
    const [out, y] = along(t);
    const a = (c / COLUMNS) * Math.PI * 2;
    // Five soft bumps under it, as on a real one, which fade out towards the middle.
    const bumps = Math.max(1 - t * 2.6, 0) ** 1.5 * Math.min(out * 3, 1);
    return [Math.sin(a) * out * (1 + 0.05 * bumps * Math.cos(a * 5)), y - 0.035 * bumps * Math.cos(a * 5), Math.cos(a) * out * (1 + 0.05 * bumps * Math.cos(a * 5))];
  }, (r) => Math.min(1, 0.35 + Math.max(1 - r / ROWS, 0) * 4), () => 0);

  shape.finish = 'rubber';
  shape.rod(Array.from({ length: 12 }, (_, i): [number, number, number] => {
    const t = i / 11;
    return [0.02 + 0.13 * t * t, 0.5 + 0.62 * t, 0.034 + 0.02 * Math.abs(t - 0.35) ** 1.5 + (i === 11 ? -0.012 : 0)];
  }), circle(12), () => 1);

  // The leaf bends down towards its tip and folds a little along the middle. Its two sides are separate sheets.
  shape.finish = 'paint';
  const leaf = (t: number, across: number): Vec => {
    const wide = 0.17 * Math.sin(Math.PI * Math.min(Math.max(t, 0), 1) ** 0.75) + 0.002;
    return [0.06 + 0.62 * t, 0.86 + 0.34 * Math.sin(t * 1.9) + Math.abs(across) * wide * 0.35, across * wide + 0.12 * t * t];
  };
  for (const under of [0, 1]) shape.sheet(12, 8, (r, c) => {
    const [x, y, z] = leaf(0.02 + (r / 12) * 0.96, (under ? 1 : -1) * ((c / 8) * 2 - 1));
    return [x, y - under * 0.012, z];
  }, () => (under ? 0.5 : 1), () => 2);

  const widest = Array.from({ length: 200 }, (_, i) => along(i / 199));
  return { ...shape.done('apple'), bowl: { low: LOW, high: HIGH, wide: (y) => Math.max(...widest.filter(([, at]) => Math.abs(at - y) < 0.02).map(([out]) => out), 0.05) - 0.012 } };
});
