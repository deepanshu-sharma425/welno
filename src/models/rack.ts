import { circle, hexagon, kept, Shape } from './mesh.ts';

const [FRAME, STEEL, FIRST] = [0, 1, 2];
/** How high each shelf is, and how large what's on it is. */
const shelves = [[0.62, 0.8], [0.02, 0.93], [-0.64, 1.08]];

/** A rack with three rows of dumbbells, each pair in a colour of its own. */
export const rack = kept(() => {
  const shape = new Shape();
  [shape.size, shape.up] = [0.85, -0.02];
  const [round, six] = [circle(20), hexagon(0.14)];
  shape.finish = 'rubber';
  shape.part = FRAME;
  for (const x of [-0.98, 0.98]) {
    shape.posed([x, -0.02, -0.02], [-0.2, 0, 0], () => shape.block([0, 0, 0], [0.05, 0.98, 0.09], 8, [20, 36]));
    shape.block([x, -1, 0.02], [0.06, 0.055, 0.52], 8, [16, 40]);
  }
  shelves.forEach(([y, size], row) => {
    const z = -0.2 * (y - 0.1);
    // Two rails, tipped towards us.
    shape.finish = 'metal';
    shape.part = STEEL;
    for (const [up, out] of [[-0.17, 0.13], [-0.11, -0.13]]) shape.posed([0, y + up * size, z + out * size], [0, 0, 0], () => shape.turn([[-0.96, 0.034], [0.96, 0.034]], round));
    for (const s of [-1, 1]) shape.posed([s * 0.45, y + 0.02, z], [0.25, 0, 0], () => {
      shape.finish = 'metal';
      shape.part = STEEL;
      shape.turn([[-0.16 * size, 0.042 * size], [0, 0.05 * size, 0.05], [0.16 * size, 0.042 * size]], round);
      shape.finish = 'rubber';
      shape.part = FIRST + row * 2 + (s > 0 ? 1 : 0);
      for (const side of [-1, 1]) {
        const [from, to] = side > 0 ? [0.13, 0.4] : [-0.4, -0.13];
        shape.turn([[from, 0], [from, 0.13, 0.01], [from + 0.03, 0.18, 0.02], [to - 0.03, 0.18, 0.02], [to, 0.13, 0.01], [to, 0]].map(([a, r, bend]) => [a * size, r * size, bend] as [number, number, number?]), six);
      }
      shape.finish = 'metal';
      shape.part = STEEL;
      for (const side of [-1, 1]) shape.turn((side > 0 ? [[0.395, 0.1], [0.415, 0.09, 0.006], [0.415, 0]] : [[-0.415, 0], [-0.415, 0.09, 0.006], [-0.395, 0.1]])
        .map(([a, r, bend]) => [a * size, r * size, bend] as [number, number, number?]), round);
    });
  });
  return shape.done('rack');
});

/** One colour for each dumbbell, from the top left. */
export const rackPaint = (colors: string[]) => [{ color: '#3A3F49' }, { color: '#D5DAE0' }, ...Array.from({ length: 6 }, (_, i) => ({ color: colors[i % colors.length] }))];
