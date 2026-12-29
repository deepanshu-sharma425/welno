import { circle, kept, Shape } from './mesh.ts';

const [SHELL, SCREEN, LIGHT, TRIM, STEEL] = [0, 1, 2, 3, 4];

/** The coach: a small robot that waves. */
export const robot = kept(() => {
  const shape = new Shape();
  [shape.size, shape.up] = [0.89, 0.02];
  const round = circle(32);
  shape.finish = 'rubber';
  shape.part = SHELL;
  shape.block([0, 0.3, 0], [0.78, 0.58, 0.6], 4, [32, 64]);
  shape.block([0, -0.86, 0], [0.56, 0.4, 0.42], 3, [24, 48]);

  // Its face is a dark, shiny screen with lights on it.
  shape.finish = 'metal';
  shape.part = SCREEN;
  shape.block([0, 0.29, 0.5], [0.61, 0.41, 0.14], 5, [28, 56]);
  shape.finish = 'bead';
  shape.part = LIGHT;
  for (const x of [-0.25, 0.25]) shape.block([x, 0.36, 0.63], [0.085, 0.13, 0.03], 2.6, [14, 24]);
  shape.print([Array.from({ length: 13 }, (_, i) => {
    const a = ((i / 12) * 1.7 + 0.72) * -1;
    return [Math.cos(a) * 0.17, 0.2 + Math.sin(a) * 0.12] as const;
  })], 0.024, 0.02, (x, y, up) => [x, y, 0.637 + up]);
  shape.block([0, -0.8, 0.41], [0.1, 0.1, 0.04], 2, [12, 24]);
  shape.ball(0, 1.17, 0.095, circle(24), () => LIGHT, 0, 14);

  shape.finish = 'metal';
  shape.part = STEEL;
  shape.turn([[0.85, 0], [0.85, 0.11, 0.02], [0.9, 0.08, 0.02], [0.93, 0.028, 0.02], [1.1, 0.028]], round, { axis: 'y' });
  shape.turn([[-0.54, 0], [-0.54, 0.2], [-0.5, 0.25, 0.02], [-0.44, 0.2, 0.02], [-0.39, 0.25, 0.02], [-0.33, 0.2, 0.02], [-0.26, 0.22]], round, { axis: 'y' });
  shape.turn([[0.36, 0.17], [0.44, 0.17, 0.012], [0.445, 0.125, 0.012], [0.42, 0.11]].map(([z, r, bend]) => [z, r, bend] as [number, number, number?]), round, { axis: 'z' });

  shape.finish = 'rubber';
  for (const mirror of [false, true]) {
    shape.mirror = mirror;
    shape.part = TRIM;
    shape.posed([0, 0.3, 0], [0, 0, 0], () => shape.turn([[0.7, 0], [0.7, 0.24, 0.02], [0.86, 0.22, 0.05], [0.93, 0.12, 0.03], [0.94, 0]], round));
    // One arm hangs, the other is up.
    const [x, y, lean] = mirror ? [0.67, -0.86, 0.22] : [0.78, -0.5, 2.35];
    shape.part = SHELL;
    shape.posed([x, y, 0.04], [0, 0, lean], () => shape.block([0, 0, 0], [0.115, 0.3, 0.13], 2.6, [16, 28]));
    shape.part = TRIM;
    shape.posed([x + Math.sin(lean) * 0.3, y - Math.cos(lean) * 0.3, 0.04], [0, 0, lean], () => {
      shape.block([0, 0, 0], [0.13, 0.13, 0.12], 2.2, [14, 24]);
      shape.block([-0.12, 0.03, 0.02], [0.05, 0.09, 0.05], 2, [10, 16]);
    });
  }
  return shape.done('robot');
});

export const robotPaint = (accent: string, trim = accent) => [{ color: '#EDF1F6' }, { color: '#141A24' }, { color: accent, fill: 1 }, { color: trim }, { color: '#B9C2CC' }];
