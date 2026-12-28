import { circle, curve, kept, Shape, type Bend, type Vec } from './mesh.ts';
import { bands, BOTTOM, levelAt, stand, TOP, TRIM } from './stand.ts';

/** Rises from 0 to 1 and back as t goes from 0 to 1. */
const hump = (t: number) => Math.max(Math.sin(Math.min(Math.max(t, 0), 1) * Math.PI), 0);

/** A cup with two handles and a star. */
export const trophy = kept((text: string) => {
  const shape = new Shape();
  const round = circle(60);
  const spin = (outline: Bend[]) => shape.turn(outline, round, { axis: 'y', ...bands });
  stand(shape, text);

  // The foot, the stem with its knob, and the bowl.
  spin([[BOTTOM - 0.015, 0.44, 0, 0.5], [-0.835, 0.45, 0.012], [-0.81, 0.45, 0.012], [-0.795, 0.41, 0.01, 0.8], [-0.77, 0.4, 0.05], [-0.69, 0.2, 0.09, 0.8], [-0.5, 0.095, 0.1], [-0.4, 0.085, 0, 0.7]]);
  spin([[-0.41, 0.08, 0, 0.5], [-0.405, 0.125, 0.008], [-0.385, 0.125, 0.008], [-0.38, 0.09, 0.006, 0.6], [-0.35, 0.15, 0.04], [-0.29, 0.165, 0.05], [-0.23, 0.15, 0.04], [-0.2, 0.09, 0.006, 0.6], [-0.195, 0.125, 0.008], [-0.175, 0.125, 0.008], [-0.17, 0.08, 0, 0.5]]);
  spin([[-0.18, 0.085, 0, 0.6], [-0.1, 0.09, 0.03, 0.7], [-0.065, 0.14, 0.02, 0.7], [-0.05, 0.14, 0.006]]);
  // Its lower half has lobes, like petals, that fade out towards a band.
  const [LOBES, ROWS, COLUMNS] = [16, 16, 16 * 7];
  const bowl = (t: number) => 0.13 + 0.435 * Math.sin((Math.max(t, 0) * Math.PI) / 2) ** 0.8;
  shape.sheet(ROWS, COLUMNS, (r, c) => {
    const t = r / ROWS;
    const a = (c / COLUMNS) * Math.PI * 2;
    const swell = hump(t * 1.02) ** 0.6;
    const radius = bowl(t) + 0.034 * swell * Math.abs(Math.sin((a * LOBES) / 2)) ** 0.7;
    return [Math.sin(a) * radius, -0.05 + t * 0.35, Math.cos(a) * radius];
  }, (_, c) => 0.55 + 0.45 * Math.abs(Math.sin((c / COLUMNS) * Math.PI * LOBES)) ** 0.5, levelAt);
  spin([[0.295, 0.56, 0, 0.6], [0.3, 0.592, 0.01], [0.345, 0.602, 0.014], [0.352, 0.577, 0.02, 0.7], [0.5, 0.612, 0.1], [0.75, 0.655, 0.1], [0.95, 0.685, 0.06], [1.0, 0.71, 0.03, 0.8], [1.02, 0.755, 0.016], [1.05, 0.765, 0.014], [TOP - 0.02, 0.745, 0.016], [TOP - 0.025, 0.69, 0.016], [1.0, 0.655, 0.05, 0.8], [0.7, 0.61, 0.1, 0.55], [0.42, 0.5, 0.12, 0.35], [0.3, 0.28, 0.12, 0.25], [0.28, 0, 0, 0.2]]);

  // Two handles: S-shaped rods from the rim to the bowl, thickest at the shoulder, with a ball at each end.
  const path = [[0.6, 0.76], [0.7, 0.85], [0.8, 0.905], [0.93, 0.89], [1.01, 0.76], [0.99, 0.55], [0.88, 0.38], [0.74, 0.27], [0.62, 0.2], [0.5, 0.17], [0.4, 0.16]];
  const STEPS = 44;
  const places = Array.from({ length: STEPS + 1 }, (_, k): [number, number, number] => {
    const [x, y] = curve(path, k / STEPS);
    return [x, y, 0.036 + 0.026 * hump((k / STEPS) * 1.15) ** 0.7];
  });
  const [rod, bead] = [circle(12), circle(14)];
  for (const mirror of [false, true]) {
    shape.mirror = mirror;
    shape.rod(places, rod, levelAt);
    shape.ball(0.965, 0.905, 0.05, bead, levelAt);
    shape.ball(0.655, 0.155, 0.05, bead, levelAt);
  }
  shape.mirror = false;

  // A star with sharp facets on the front and back of the bowl.
  shape.part = TRIM;
  const surface = (x: number, y: number, lift: number): Vec => {
    const radius = 0.612 + (y - 0.5) * 0.17 + lift;
    return [x, y, Math.sqrt(Math.max(radius * radius - x * x, 0))];
  };
  for (const side of [1, -1]) {
    const tip = (i: number): Vec => {
      const r = i % 2 ? 0.088 : 0.215;
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const [x, y, z] = surface(Math.cos(a) * r, 0.665 + Math.sin(a) * r, 0.004);
      return [x * side, y, z * side];
    };
    const middle: Vec = [0, 0.665, 0.7 * side];
    for (let i = 0; i < 10; i++) {
      shape.face([tip(i), tip(i + 1), middle]);
    }
  }
  return shape.done(`trophy ${text}`);
});
