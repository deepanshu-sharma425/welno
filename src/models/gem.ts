import { mix } from '../lib/hues.ts';
import { kept, Shape, type Vec } from './mesh.ts';

const SHADES = 8;
const at = (degrees: number, r: number, y: number): Vec => [Math.sin((degrees * Math.PI) / 180) * r, y, Math.cos((degrees * Math.PI) / 180) * r];

/** A cut stone. Its facets take turns in the shades between two colours. */
export const gem = kept(() => {
  const shape = new Shape();
  [shape.size, shape.up] = [1.12, 0.24];
  shape.finish = 'rubber';
  const table = (k: number) => at(k * 45 + 22.5, 0.6, 0.5);
  const crown = (k: number) => at(k * 45, 0.86, 0.35);
  const edge = (half: number, y: number) => at(half * 22.5, 1.08, y);
  const under = (k: number) => at(k * 45, 0.62, -0.42);
  const [HIGH, LOW] = [0.12, 0.06];
  const tip: Vec = [0, -1.12, 0];
  const facet = (shade: number, ...points: Vec[]) => {
    shape.part = ((shade % SHADES) + SHADES) % SHADES;
    // Points come in any order round the facet, and it has to face out.
    const [a, b, c] = points;
    const [u, v] = [[0, 1, 2].map((i) => b[i] - a[i]), [0, 1, 2].map((i) => c[i] - a[i])];
    const out = (u[1] * v[2] - u[2] * v[1]) * a[0] + (u[2] * v[0] - u[0] * v[2]) * a[1] + (u[0] * v[1] - u[1] * v[0]) * a[2];
    shape.face(out > 0 ? points : points.toReversed());
  };
  facet(0, ...Array.from({ length: 8 }, (_, k) => table(k)));
  for (let k = 0; k < 8; k++) {
    shape.finish = 'rubber';
    facet(k * 3 + 1, table(k - 1), crown(k), table(k));
    facet(k + 2, table(k), crown(k), edge(k * 2 + 1, HIGH), crown(k + 1));
    facet(k * 5 + 4, crown(k), edge(k * 2 - 1, HIGH), edge(k * 2, HIGH));
    facet(k * 3 + 6, crown(k), edge(k * 2, HIGH), edge(k * 2 + 1, HIGH));
    for (const h of [k * 2, k * 2 + 1]) facet(3, edge(h, HIGH), edge(h, LOW), edge(h + 1, LOW), edge(h + 1, HIGH));
    // Little light gets under it, so these keep their own.
    shape.finish = 'paint';
    facet(k + 5, edge(k * 2 + 1, LOW), under(k), tip, under(k + 1));
    facet(k * 3 + 2, under(k), edge(k * 2 - 1, LOW), edge(k * 2, LOW));
    facet(k * 5 + 7, under(k), edge(k * 2, LOW), edge(k * 2 + 1, LOW));
  }
  return shape.done('gem', true);
});

export const gemPaint = (from: string, to: string) => Array.from({ length: SHADES }, (_, i) => {
  const color = mix(from, to, i / (SHADES - 1));
  return { color: i % 3 === 1 ? mix(color, '#FFFFFF', 0.3) : color, glow: i % 3 === 2 ? 0.8 : 1.05 };
});
