import { circle, curve, kept, logo, Shape, type Bend } from './mesh.ts';
import { bands, BRIGHT, levelAt, plain, stand } from './stand.ts';

const [MIDDLE, RADIUS, FLAT] = [-0.24, 0.6, -0.34 * Math.PI];
/** From the ball, up one side, across and down the other. */
const handle = [[-0.3, 0.1], [-0.4, 0.34], [-0.455, 0.6], [-0.4, 0.85], [-0.2, 0.97], [0, 0.985], [0.2, 0.97], [0.4, 0.85], [0.455, 0.6], [0.4, 0.34], [0.3, 0.1]];

/** The kettlebell itself, with the app's icon on both sides. */
function bell(shape: Shape) {
  const ball = Array.from({ length: 27 }, (_, i): Bend => {
    const a = FLAT + (i / 26) * (Math.PI / 2 - FLAT);
    return [MIDDLE + Math.sin(a) * RADIUS, i === 26 ? 0 : Math.cos(a) * RADIUS, 0.06];
  });
  shape.turn([[-0.87, 0, 0, 0.3], [-0.87, 0.3, 0.02, 0.4], ...ball], circle(56), { axis: 'y', ...bands });
  shape.rod(Array.from({ length: 49 }, (_, k): [number, number, number] => {
    const [x, y] = curve(handle, k / 48);
    return [x, y, 0.092 + 0.05 * Math.max(0, 1 - y * 2) ** 1.5];
  }), circle(20), levelAt);
  shape.part = BRIGHT;
  shape.finish = 'paint';
  for (const side of [1, -1]) {
    for (const [i, j] of logo) {
      const [x, y] = [i * 0.1, j * 0.1];
      const z = Math.sqrt(RADIUS * RADIUS - x * x - y * y);
      shape.dot(x * side, MIDDLE + y, z * side, (x * side) / RADIUS, y / RADIUS, (z * side) / RADIUS, 0.042, 0.014);
    }
  }
}

/** A kettlebell on a stand. */
export const kettlebell = kept((text: string) => {
  const shape = new Shape();
  stand(shape, text);
  bell(shape);
  return shape.done(`kettlebell ${text}`);
});

/** One to lift. */
export const looseKettlebell = kept(() => {
  const shape = new Shape();
  [shape.size, shape.up] = [1.22, -0.13];
  bell(shape);
  return shape.done('loose kettlebell');
});
export const looseKettlebellPaint = (accent: string) => plain('#B9C0C7', '#FFFFFF', accent);
