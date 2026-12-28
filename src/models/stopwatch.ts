import { circle, kept, Shape } from './mesh.ts';
import { BRIGHT, foot, levelAt, NAME, stand, TRIM } from './stand.ts';

const [MIDDLE, RADIUS] = [0.1, 0.66];
const [ROWS, COLUMNS] = [16, 80];

/** A stopwatch with a dial on both sides, standing in a holder. */
export const stopwatch = kept((text: string) => {
  const shape = new Shape();
  stand(shape, text);
  foot(shape, [-0.72, 0.2, 0.05], [-0.6, 0.17, 0.03], [-0.52, 0.2, 0.02], [-0.5, 0, 0, 0.6]);

  shape.up = MIDDLE;
  const high = (y: number) => levelAt(y + MIDDLE);
  // The case, bent round the dial on both sides.
  shape.sheet(ROWS, COLUMNS, (r, c) => {
    const [a, b] = [(c / COLUMNS) * Math.PI * 2, (r / ROWS - 0.5) * Math.PI * 1.3];
    const out = RADIUS - 0.03 + Math.cos(b) * 0.07;
    return [Math.sin(a) * out, Math.cos(a) * out, -Math.sin(b) * 0.16];
  }, () => 1, high);
  shape.finish = 'rubber';
  shape.part = TRIM;
  shape.turn([[-0.1, 0], [-0.1, RADIUS - 0.03, 0, 0.6]], circle(COLUMNS), { axis: 'z' });
  shape.turn([[0.1, RADIUS - 0.03, 0, 0.6], [0.1, 0]], circle(COLUMNS), { axis: 'z' });
  shape.finish = 'paint';
  const round = circle(16);
  for (const side of [1, -1]) {
    const on = (x: number, y: number, up: number) => [x * side, y, (0.1 + up) * side] as const;
    shape.part = NAME;
    for (let i = 0; i < 12; i++) {
      const [x, y] = [Math.sin((i * Math.PI) / 6), Math.cos((i * Math.PI) / 6)];
      const from = i % 3 ? 0.5 : 0.43;
      shape.print([[[x * from, y * from], [x * 0.57, y * 0.57]]], i % 3 ? 0.016 : 0.028, 0.012, on);
    }
    shape.print([[[-0.05, -0.03], [0.27, 0.16]]], 0.034, 0.02, on);
    shape.part = BRIGHT;
    shape.print([[[0, -0.12], [0, 0.42]]], 0.024, 0.032, on);
    shape.ball(0, 0, 0.05, round, () => BRIGHT, 0, 7, 0.115 * side);
  }

  // A button on top, and one on each shoulder.
  shape.finish = 'metal';
  shape.turn([[RADIUS, 0.1, 0, 0.6], [RADIUS + 0.07, 0.1, 0.01], [RADIUS + 0.075, 0.15, 0.012], [RADIUS + 0.2, 0.15, 0.03], [RADIUS + 0.205, 0]], circle(28), { axis: 'y', partAt: high });
  // Along the button, and how thick it is there.
  const knob = [[0, 0.05], [0.066, 0.05], [0.072, 0.085], [0.135, 0.085], [0.15, 0.068], [0.152, 0.002]];
  const [sin, cos] = [Math.sin(Math.PI / 4.4), Math.cos(Math.PI / 4.4)];
  for (const mirror of [false, true]) {
    shape.mirror = mirror;
    shape.sheet(knob.length - 1, 16, (r, c) => {
      const i = Math.min(Math.max(Math.floor(r), 0), knob.length - 2);
      const [out, thick] = knob[i].map((from, k) => from + (knob[i + 1][k] - from) * (r - i));
      const a = (c / 16) * Math.PI * 2;
      const [away, across] = [RADIUS + out, Math.cos(a) * thick];
      return [sin * away + cos * across, cos * away - sin * across, -Math.sin(a) * thick];
    }, () => 1, high);
  }
  return shape.done(`stopwatch ${text}`);
});
