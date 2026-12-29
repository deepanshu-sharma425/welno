import { circle, kept, Shape } from './mesh.ts';

const [GRIP, SILVER, BLACK, LENS, TRIM, FLASH] = [0, 1, 2, 3, 4, 5];

/** A camera with a big lens. */
export const camera = kept(() => {
  const shape = new Shape();
  [shape.size, shape.up] = [1.05, 0.02];
  const [fine, round] = [circle(64), circle(36)];
  shape.finish = 'rubber';
  shape.part = GRIP;
  shape.block([0, -0.1, 0], [1, 0.5, 0.27], 9, [32, 64]);
  shape.finish = 'metal';
  shape.part = SILVER;
  shape.block([0, 0.4, 0], [1.01, 0.18, 0.28], 9, [28, 64]);
  shape.block([0, -0.58, 0], [1.01, 0.08, 0.28], 9, [20, 64]);
  shape.block([0, 0.62, 0], [0.32, 0.16, 0.24], 6, [24, 48]);
  // A dial, and the button that takes the picture.
  shape.posed([-0.62, 0, 0], [0, 0, 0], () => shape.turn([[0.55, 0.15], [0.58, 0.15, 0.008], [0.67, 0.15, 0.012], [0.675, 0]], round, { axis: 'y' }));
  shape.posed([0.6, 0, 0], [0, 0, 0], () => shape.turn([[0.55, 0.17], [0.58, 0.17, 0.008], [0.62, 0.15, 0.012], [0.625, 0]], round, { axis: 'y' }));
  shape.finish = 'rubber';
  shape.part = TRIM;
  shape.posed([0.6, 0, 0], [0, 0, 0], () => shape.turn([[0.6, 0.095], [0.68, 0.095, 0.02], [0.69, 0]], round, { axis: 'y' }));

  // The lens, step by step, with a coloured ring round it.
  shape.posed([0, -0.08, 0], [0, 0, 0], () => {
    shape.finish = 'metal';
    shape.part = SILVER;
    shape.turn([[0.24, 0.5], [0.33, 0.5, 0.015], [0.335, 0.46]], fine, { axis: 'z' });
    shape.part = BLACK;
    shape.turn([[0.32, 0.455], [0.5, 0.455, 0.015], [0.51, 0.43, 0.01], [0.62, 0.43, 0.02], [0.63, 0.37, 0.01], [0.53, 0.32, 0.01, 0.6], [0.52, 0.2, 0, 0.5]], fine, { axis: 'z' });
    shape.finish = 'rubber';
    shape.part = TRIM;
    shape.turn([[0.4, 0.46], [0.405, 0.468, 0.006], [0.455, 0.468, 0.006], [0.46, 0.46]], fine, { axis: 'z' });
    // Ridges to turn it by.
    shape.part = BLACK;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      for (const z of [0.35, 0.375]) shape.dot(Math.sin(a) * 0.455, Math.cos(a) * 0.455, z, Math.sin(a), Math.cos(a), 0, 0.014, 0.01);
    }
    shape.finish = 'metal';
    shape.part = LENS;
    shape.block([0, 0, 0.5], [0.325, 0.325, 0.09], 2, [28, 48]);
  });
  // The window to look through, and the flash.
  shape.block([0, 0.63, 0.22], [0.16, 0.08, 0.04], 5, [16, 32]);
  shape.finish = 'bead';
  shape.part = FLASH;
  shape.block([0.68, 0.38, 0.26], [0.17, 0.09, 0.05], 6, [16, 32]);
  // A strap ring on each side.
  shape.finish = 'metal';
  shape.part = SILVER;
  for (const s of [1, -1]) shape.rod(Array.from({ length: 21 }, (_, i): [number, number, number] => {
    const a = (i / 20) * Math.PI * 2;
    return [1.03 * s + Math.cos(a) * 0.07, 0.38 + Math.sin(a) * 0.07, 0.018];
  }), circle(10), () => SILVER);
  return shape.done('camera');
});

export const cameraPaint = (grip: string, trim: string) => [
  { color: grip }, { color: '#E3E7EC' }, { color: '#3B4048' }, { color: '#2D5CA8', glow: 1.1 }, { color: trim }, { color: '#FFF6DC', fill: 1 },
];
