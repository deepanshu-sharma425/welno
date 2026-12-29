import { HALF, lettering } from './letters.ts';
import { circle, kept, polygon, Shape, type Vec } from './mesh.ts';

const [GOLD, SILVER, BRONZE, NUMBERS, BASE] = [0, 1, 2, 3, 4];
const FLOOR = -0.98;
/** Which place, where it stands and how high it is. */
const steps = [[1, 0, 0.08, GOLD], [2, -0.64, -0.24, SILVER], [3, 0.64, -0.5, BRONZE]] as const;

/** The three steps winners stand on, with a star, a ball and a cup in their metals. */
export const podium = kept(() => {
  const shape = new Shape();
  [shape.size, shape.up] = [0.84, -0.03];
  const square = polygon(4, 0.12, Math.PI / 4, 5);
  const side = 0.31 / Math.cos(Math.PI / 4);
  shape.finish = 'rubber';
  shape.part = BASE;
  shape.block([0, FLOOR - 0.05, 0], [1.08, 0.07, 0.46], 8, [16, 60]);
  for (const [place, x, top, part] of steps) {
    shape.posed([x, 0, 0], [0, 0, 0], () => {
      shape.finish = 'metal';
      shape.part = part;
      shape.turn([[FLOOR, 0], [FLOOR, side], [top - 0.1, side, 0.01], [top - 0.09, side + 0.03, 0.012], [top, side + 0.03, 0.025], [top, 0]], square, { axis: 'y' });
      shape.finish = 'paint';
      shape.part = NUMBERS;
      const { strokes } = lettering(String(place));
      const size = place === 1 ? 0.42 : 0.3;
      const middle = (top - 0.1 + FLOOR) / 2;
      for (const front of [1, -1]) shape.print(strokes, HALF, 0.05, (a, b, up): Vec => [a * size * front, middle + b * size, (0.31 + up * size) * front]);
    });
  }

  // A star with facets for the first.
  shape.finish = 'metal';
  shape.part = GOLD;
  const tip = (i: number, z: number): Vec => {
    const [r, a] = [i % 2 ? 0.19 : 0.42, Math.PI / 2 + (i * Math.PI) / 5];
    return [Math.cos(a) * r, 0.68 + Math.sin(a) * r, z];
  };
  for (let i = 0; i < 10; i++) {
    shape.face([tip(i, 0.05), tip(i + 1, 0.05), [0, 0.68, 0.17]]);
    shape.face([tip(i + 1, -0.05), tip(i, -0.05), [0, 0.68, -0.17]]);
    shape.face([tip(i, -0.05), tip(i + 1, -0.05), tip(i + 1, 0.05), tip(i, 0.05)]);
  }
  const round = circle(32);
  shape.turn([[0.08, 0.17], [0.12, 0.17, 0.02], [0.15, 0.06, 0.04], [0.36, 0.05]], round, { axis: 'y' });

  // A cup for the second, and a medal ball for the third.
  shape.part = SILVER;
  shape.posed([-0.64, -0.24, 0], [0, 0, 0], () => {
    shape.turn([[0, 0.15], [0.035, 0.15, 0.015], [0.07, 0.045, 0.03], [0.17, 0.045, 0.03], [0.24, 0.14, 0.05], [0.46, 0.2, 0.02], [0.47, 0.18, 0.012], [0.3, 0.12, 0.05], [0.26, 0]], round, { axis: 'y' });
    for (const s of [1, -1]) shape.rod(Array.from({ length: 13 }, (_, i): [number, number, number] => {
      const a = (i / 12 - 0.5) * 2.9;
      return [(0.15 + Math.cos(a) * 0.12) * s, 0.33 + Math.sin(a) * 0.1 * s, 0.02];
    }), circle(10), () => SILVER);
  });
  shape.part = BRONZE;
  shape.posed([0.64, -0.5, 0], [0, 0, 0], () => {
    shape.turn([[0, 0.14], [0.04, 0.14, 0.015], [0.08, 0.05, 0.03], [0.13, 0.06]], round, { axis: 'y' });
    shape.ball(0, 0.28, 0.17, round, () => BRONZE, 0, 20);
  });
  return shape.done('podium');
});

export const podiumPaint = [{ color: '#FFC83D', glow: 1.15 }, { color: '#DDE3EA', glow: 1.1 }, { color: '#E08A4E', glow: 1.1 }, { color: '#15171C' }, { color: '#2B2F38' }];
