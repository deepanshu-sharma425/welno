import { circle, curve, kept, Shape, type Vec } from './mesh.ts';

const [SKIN, RED, STEEL, GLASS, FIRE, CORE] = [0, 1, 2, 3, 4, 5];
/** Its side from the nozzle to the tip: how far out, and how high. */
const side = [[0.24, -0.5], [0.33, -0.25], [0.37, 0.08], [0.335, 0.42], [0.23, 0.74], [0.1, 0.98], [0.004, 1.12]];
/** Where the nose begins, along that side. */
const NOSE = 0.6;
const WINDOW = 0.22;

/** A rocket on its way up. */
export const rocket = kept(() => {
  const shape = new Shape();
  const around = (r: number, a: number, y: number): Vec => [Math.sin(a) * r, y, Math.cos(a) * r];
  const hull = (from: number, to: number, rows: number, grow: number, part: number) => shape.sheet(rows, 48, (r, c) => {
    const [out, y] = curve(side, from + (r / rows) * (to - from));
    return around(Math.max(out + grow, 0.002), (c / 48) * Math.PI * 2, y);
  }, () => 1, () => part);
  shape.finish = 'rubber';
  hull(0.002, NOSE, 20, 0, SKIN);
  hull(NOSE + 0.02, 0.998, 14, 0, RED);
  shape.finish = 'metal';
  hull(NOSE - 0.012, NOSE + 0.032, 3, 0.012, STEEL);
  shape.part = STEEL;
  shape.turn([[-0.5, 0], [-0.5, 0.26, 0.02], [-0.55, 0.26, 0.02], [-0.6, 0.19, 0.03], [-0.72, 0.25, 0.012], [-0.72, 0.21], [-0.62, 0.1, 0, 0.3]].reverse() as [number, number, number?, number?][], circle(36), { axis: 'y' });

  // A round window in a steel ring.
  shape.up = WINDOW;
  shape.turn([[0.29, 0.19], [0.372, 0.18, 0.02], [0.385, 0.15, 0.02], [0.36, 0.125]], circle(36), { axis: 'z' });
  shape.finish = 'paint';
  shape.part = GLASS;
  shape.turn([[0.362, 0.13], [0.374, 0]], circle(24), { axis: 'z' });
  shape.up = 0;

  // Four fins, thick by the hull and thin at the tip, swept back.
  shape.finish = 'rubber';
  for (let k = 0; k < 4; k++) {
    const [sin, cos] = [Math.sin((k + 0.5) * (Math.PI / 2)), Math.cos((k + 0.5) * (Math.PI / 2))];
    shape.sheet(10, 18, (r, c) => {
      const s = Math.min(Math.max(r / 10, 0), 1);
      const [high, low] = [0.02 - 0.72 * s ** 1.25, -0.46 - 0.42 * s ** 0.8];
      const a = (c / 18) * Math.PI * 2;
      const [out, thick] = [0.26 + 0.44 * s, 0.045 * (1 - 0.75 * s) * Math.sin(a)];
      return [sin * out - cos * thick, (high + low) / 2 + ((high - low) / 2) * Math.cos(a), cos * out + sin * thick];
    }, () => 1, () => RED);
  }

  // The fire under it, with a brighter one inside.
  shape.finish = 'bead';
  const flame = (wide: number, long: number, part: number, waves: number) => shape.sheet(18, 28, (r, c) => {
    const t = 0.004 + (r / 18) * 0.992;
    const a = (c / 28) * Math.PI * 2;
    const out = wide * 1.75 * t ** 0.42 * Math.max(1 - t, 0) ** 0.95 * (1 + waves * t * Math.cos(a * 5));
    return around(out, -a, -0.62 - long * t);
  }, () => 1, () => part);
  flame(0.2, 0.62, FIRE, 0.22);
  // It shows where the outer one is thinnest.
  flame(0.24, 0.3, CORE, 0);
  return shape.done('rocket', true);
});

export const rocketPaint = (color: string) => [
  { color: '#E9ECEF' }, { color }, { color: '#C9CED4' }, { color: '#152A3D' }, { color: '#FF8A1F', fill: 1 }, { color: '#FFD75E', fill: 1 },
];
