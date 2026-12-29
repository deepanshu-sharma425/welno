import { HALF, lettering } from './letters.ts';
import { circle, kept, Shape, type Vec } from './mesh.ts';

const [PAPER, HEAD, STEEL, DAY, DONE, TODAY, NUMBER] = [0, 1, 2, 3, 4, 5, 6];

/** A month, with a light for every day someone trained and how many there were at the top. `first` is the column of the 1st, from 0. */
export const calendar = kept((first: number, days: number, today: number, trained: number[]) => {
  const shape = new Shape();
  [shape.size, shape.up] = [1.06, 0.02];
  shape.finish = 'rubber';
  shape.part = PAPER;
  shape.block([0, -0.12, 0], [0.92, 0.86, 0.11], 12, [40, 72]);
  shape.part = HEAD;
  shape.block([0, 0.56, 0], [0.935, 0.24, 0.125], 12, [32, 72]);

  shape.finish = 'metal';
  shape.part = STEEL;
  const wire = circle(14);
  for (const x of [-0.52, -0.3, 0.3, 0.52]) shape.posed([x, 0.76, 0], [0, Math.PI / 2, 0], () => shape.rod(Array.from({ length: 25 }, (_, i): [number, number, number] => {
    const a = (i / 24) * Math.PI * 2;
    return [Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.026];
  }), wire, () => STEEL));

  const done = new Set(trained);
  const { strokes } = lettering(String(trained.length));
  for (const side of [1, -1]) {
    shape.finish = 'paint';
    shape.part = NUMBER;
    shape.print(strokes, HALF, 0.06, (x, y, up): Vec => [x * 0.27 * side, 0.545 + y * 0.27, (0.124 + up * 0.27) * side]);
    for (let day = 1; day <= days; day++) {
      const cell = first + day - 1;
      const [x, y] = [((cell % 7) - 3) * 0.236 * side, 0.2 - Math.floor(cell / 7) * 0.187];
      if (day === today) {
        shape.finish = 'paint';
        shape.part = TODAY;
        shape.block([x, y, 0.105 * side], [0.107, 0.094, 0.018], 4, [8, 20]);
      }
      shape.finish = done.has(day) ? 'bead' : 'rubber';
      shape.part = done.has(day) ? DONE : DAY;
      shape.block([x, y, 0.112 * side], [0.084, 0.071, done.has(day) ? 0.045 : 0.024], 3.4, [8, 20]);
    }
  }
  return shape.done(`calendar ${first} ${days} ${today} ${trained}`);
});

export const calendarPaint = (head: string, done: string) => [
  { color: '#F6F7F9' }, { color: head }, { color: '#C4CBD3' }, { color: '#D3D8DF' }, { color: done, fill: 1 }, { color: '#1B1E24' }, { color: '#FFFFFF' },
];
