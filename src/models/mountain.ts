import { circle, kept, Shape, type Vec } from './mesh.ts';
import { bands, BASE, BRIGHT, NAME, plain, stand, TRIM } from './stand.ts';

/** From 0 to 1, without a pattern to see, but the same every time. */
const any = (i: number, k: number) => {
  const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const [SIDES, ROWS] = [11, 6];

/** One rocky peak, with snow above a height. */
function peak(shape: Shape, { x, z, from, top, wide, snow, seed }: Record<'x' | 'z' | 'from' | 'top' | 'wide' | 'snow' | 'seed', number>) {
  const at = (row: number, side: number): Vec => {
    if (row === ROWS) return [x, top, z];
    const s = (side + SIDES) % SIDES;
    const t = row / ROWS;
    const a = ((s + (row % 2) * 0.5 + (any(s, row + seed) - 0.5) * 0.5) / SIDES) * Math.PI * 2;
    // Ridges run down from the top, so every other side stands out.
    const out = wide * (1 - t) ** 0.88 * (0.82 + 0.3 * any(s, seed + (row >> 1)) + (s % 2 ? 0.1 : 0));
    return [x + Math.sin(a) * out, from + (top - from) * (t + (row ? (any(s, row * 7 + seed) - 0.5) * 0.09 : 0)), z + Math.cos(a) * out];
  };
  const faces: Vec[][] = [];
  const add = (points: Vec[]) => {
    faces.push(points);
    const icy = points.reduce((n, p) => n + p[1], 0) / 3 > snow;
    shape.finish = icy ? 'rubber' : 'metal';
    shape.part = TRIM;
    shape.face(points, icy ? {} : bands);
  };
  for (let row = 0; row < ROWS; row++) {
    for (let s = 0; s < SIDES; s++) {
      const [a, b, c, d] = [at(row, s), at(row, s + 1), at(row + 1, s + (row % 2)), at(row + 1, s + (row % 2) - 1)];
      add([a, b, c]);
      if (row < ROWS - 1) add([a, c, d]);
    }
  }
  return faces;
}

/** Three peaks, the highest with a flag on it. Returns all their faces. */
function peaks(shape: Shape, from: number): Vec[][] {
  const faces = [
    { x: 0, z: 0, from, top: 0.76, wide: 0.6, seed: 3, snow: 0.34 },
    { x: -0.36, z: 0.12, from, top: 0.14, wide: 0.36, seed: 11, snow: -0.04 },
    { x: 0.3, z: 0.18, from, top: -0.14, wide: 0.32, seed: 5, snow: 9 },
  ].flatMap((p) => peak(shape, p));
  shape.finish = 'metal';
  shape.turn([[0.7, 0.014], [1.18, 0.014, 0.006], [1.18, 0]], circle(10), { axis: 'y', ...bands });
  // The flag flies in the wind. Its two sides are separate sheets.
  shape.finish = 'paint';
  for (const side of [1, -1]) {
    shape.sheet(4, 14, (r, c) => {
      const t = side > 0 ? c / 14 : 1 - c / 14;
      return [0.014 + t * 0.34, 0.93 + (r / 4) * 0.23 - t * 0.03, 0.045 * t * Math.sin(t * 7) + 0.004 * side];
    }, () => 1, () => BRIGHT);
  }
  return faces;
}

/** A mountain on a stand. */
export const mountain = kept((text: string) => {
  const shape = new Shape();
  stand(shape, text);
  peaks(shape, -0.88);
  return shape.done(`mountain ${text}`);
});

/** How far from the middle the rock ends at a height, looking one way. */
function outAt(faces: Vec[][], angle: number, y: number): number {
  const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
  let most = 0;
  for (const [a, b, c] of faces) {
    // Where the line from the middle goes through this face, as shares of its three corners.
    const across = (p: Vec) => p[0] * dz - p[2] * dx;
    const [ax, ay, bx, by, cx, cy] = [across(a), a[1] - y, across(b), b[1] - y, across(c), c[1] - y];
    const all = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    const [u, v, w] = [(bx * cy - cx * by) / all, (cx * ay - ax * cy) / all, (ax * by - bx * ay) / all];
    if (u >= 0 && v >= 0 && w >= 0) most = Math.max(most, u * (a[0] * dx + a[2] * dz) + v * (b[0] * dx + b[2] * dz) + w * (c[0] * dx + c[2] * dz));
  }
  return most;
}

const LIGHTS = 54;
/** A mountain with a trail of lights that winds up to its flag. */
export const trail = kept(() => {
  const shape = new Shape();
  [shape.size, shape.up] = [1.08, -0.11];
  const faces = peaks(shape, -0.86);
  shape.finish = 'rubber';
  shape.part = BASE;
  shape.turn([[-0.93, 0], [-0.93, 0.75, 0.02, 0.6], [-0.86, 0.72, 0.03], [-0.86, 0, 0, 0.5]], circle(48), { axis: 'y' });
  shape.finish = 'bead';
  const small = circle(9);
  for (let i = 0; i < LIGHTS; i++) {
    const t = (i + 0.5) / LIGHTS;
    const [y, a] = [-0.8 + 1.5 * t, 0.9 + 4.4 * Math.PI * t ** 0.8];
    const out = outAt(faces, a, y) + 0.014;
    shape.ball(Math.sin(a) * out, y, 0.025, small, () => NAME, t, 6, Math.cos(a) * out);
  }
  return shape.done('trail');
});

/** Lights as far up as someone has come, from 0 to 1. */
export const trailPaint = (full: number, color: string) => {
  const paint: { color: string; fill?: number }[] = plain('#B3BCC5', '#F2F4F6', color);
  [paint[BASE], paint[NAME], paint[BRIGHT]] = [{ color: '#33403A' }, { color, fill: full }, { color: full < 1 ? '#D5D9DD' : color, fill: 1 }];
  return paint;
};
