import { circle, kept, Shape } from './mesh.ts';

const [CASE, FACE, MARKS, HANDS, BELLS, STEEL] = [0, 1, 2, 3, 4, 5];

/** An alarm clock that shows a time, in minutes after midnight. */
export const clock = kept((minutes: number) => {
  const shape = new Shape();
  [shape.size, shape.up] = [1.06, -0.1];
  const [fine, round, thin] = [circle(72), circle(32), circle(12)];
  shape.finish = 'rubber';
  shape.part = CASE;
  shape.turn([[-0.26, 0], [-0.26, 0.6, 0.05], [-0.2, 0.78, 0.08], [0.18, 0.8, 0.05], [0.25, 0.77, 0.03], [0.25, 0.7, 0.012], [0.2, 0.68]], fine, { axis: 'z' });
  shape.finish = 'paint';
  shape.part = FACE;
  shape.turn([[0.2, 0.7], [0.205, 0]], fine, { axis: 'z' });

  const on = (x: number, y: number, up: number) => [x, y, 0.205 + up] as const;
  shape.part = MARKS;
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const [from, half] = i % 15 === 0 ? [0.5, 0.024] : i % 5 === 0 ? [0.54, 0.016] : [0.6, 0.006];
    shape.print([[[Math.sin(a) * from, Math.cos(a) * from], [Math.sin(a) * 0.635, Math.cos(a) * 0.635]]], half, 0.008, on);
  }
  const hand = (turn: number, long: number, half: number, up: number, part: number) => {
    shape.part = part;
    const [sin, cos] = [Math.sin(turn * Math.PI * 2), Math.cos(turn * Math.PI * 2)];
    shape.print([[[-sin * 0.09, -cos * 0.09], [sin * long, cos * long]]], half, up, on);
  };
  hand((minutes / 720) % 1, 0.34, 0.034, 0.02, HANDS);
  hand((minutes / 60) % 1, 0.52, 0.022, 0.032, HANDS);
  shape.finish = 'rubber';
  shape.part = CASE;
  shape.turn([[0.2, 0.05], [0.25, 0.05, 0.012], [0.255, 0]], round, { axis: 'z' });

  for (const s of [1, -1]) {
    // A bell on each shoulder, and a foot below it.
    shape.posed([0.47 * s, 0.76, 0], [0, 0, -0.55 * s], () => {
      shape.finish = 'metal';
      shape.part = STEEL;
      shape.turn([[-0.1, 0.03], [0.08, 0.03]], thin, { axis: 'y' });
      shape.part = BELLS;
      shape.turn([[0.02, 0.24, 0, 0.5], [0.02, 0.31, 0.012], [0.05, 0.31, 0.012], [0.14, 0.28, 0.08], [0.24, 0.17, 0.08], [0.275, 0]], fine, { axis: 'y' });
      shape.part = STEEL;
      shape.ball(0, 0.3, 0.045, round, () => STEEL, 0, 12);
    });
    shape.part = STEEL;
    shape.posed([0.5 * s, -0.68, 0], [0, 0, 0.62 * s], () => {
      shape.turn([[-0.26, 0], [-0.26, 0.055, 0.02], [-0.16, 0.06, 0.02], [-0.12, 0.034, 0.02], [0.08, 0.034]], round, { axis: 'y' });
    });
  }
  // The hammer between the bells, and the handle over them.
  shape.turn([[0.72, 0.03], [0.98, 0.03]], thin, { axis: 'y' });
  shape.block([0, 1, 0], [0.12, 0.05, 0.05], 3, [14, 28]);
  shape.rod(Array.from({ length: 25 }, (_, i): [number, number, number] => {
    const a = Math.PI * (i / 24);
    return [-Math.cos(a) * 0.36, 1.02 + Math.sin(a) * 0.17, 0.03];
  }), thin, () => STEEL);
  return shape.done(`clock ${minutes}`);
});

export const clockPaint = (color: string, bells: string) => [{ color }, { color: '#FBFAF6' }, { color: '#2A2D34' }, { color: '#16181D' }, { color: bells, glow: 1.1 }, { color: '#D5DAE0' }];
