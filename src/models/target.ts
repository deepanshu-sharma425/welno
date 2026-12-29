import { circle, kept, Shape } from './mesh.ts';

const [WHITE, RING, GOLD, WOOD, SHAFT, FEATHER] = [0, 1, 2, 3, 4, 5];
const EDGES = [0.98, 0.79, 0.6, 0.41, 0.22, 0];

/** An archery target on its stand, hit in the middle. */
export const target = kept(() => {
  const shape = new Shape();
  shape.up = 0.12;
  const fine = circle(72);
  shape.finish = 'rubber';
  // A thick mat, a little higher in the middle, with a ring for each score on both sides.
  shape.part = WHITE;
  shape.turn([[-0.1, EDGES[0] - 0.02], [-0.085, EDGES[0], 0.015], [0.085, EDGES[0], 0.015], [0.1, EDGES[0] - 0.02]], fine, { axis: 'z' });
  for (let i = 0; i < 5; i++) {
    shape.part = i === 4 ? GOLD : i % 2 ? WHITE : RING;
    const [from, to] = [0.1 + i * 0.012, 0.1 + (i + 1) * 0.012];
    const start = i ? EDGES[i] : EDGES[0] - 0.02;
    shape.turn([[from, start], [to, start - 0.012, 0.006], [to, EDGES[i + 1]]], fine, { axis: 'z' });
    shape.turn([[-to, EDGES[i + 1]], [-to, start - 0.012, 0.006], [-from, start]], fine, { axis: 'z' });
  }

  shape.part = WOOD;
  const leg = circle(14);
  for (const s of [1, -1]) shape.rod([[0.5 * s, -0.72, 0.05], [0.62 * s, -0.96, 0.05], [0.74 * s, -1.2, 0.045]], leg, () => WOOD);
  shape.posed([0, -0.7, -0.1], [0.75, 0, 0], () => shape.rod([[0, 0, 0.045], [0, -0.35, 0.045], [0, -0.66, 0.04]], leg, () => WOOD));
  shape.posed([0, -0.98, 0], [0, 0, 0], () => shape.turn([[-0.63, 0.03], [0.63, 0.03]], leg));

  // Three arrows. The best one is right in the middle.
  const thin = circle(12);
  for (const [x, y, tx, ty, long] of [[0, 0, 0.16, 0.5, 0.86], [-0.3, 0.33, 0.1, 0.42, 0.7], [0.36, -0.2, 0.22, 0.56, 0.7]]) {
    shape.posed([x, y, 0.12], [tx, ty, 0], () => {
      shape.finish = 'metal';
      shape.part = SHAFT;
      shape.turn([[0, 0.019], [long, 0.019], [long + 0.012, 0.026, 0.004], [long + 0.05, 0.026, 0.006], [long + 0.055, 0]], thin, { axis: 'z' });
      shape.finish = 'rubber';
      shape.part = FEATHER;
      for (let k = 0; k < 3; k++) shape.posed([x, y, 0.12], [tx, ty, 0], () => {
        const a = (k / 3) * Math.PI * 2 + 0.5;
        const [sin, cos] = [Math.sin(a), Math.cos(a)];
        for (const s of [1, -1]) shape.face([[0.016, long - 0.3], [0.085, long - 0.22], [0.085, long - 0.04], [0.016, long]]
          .map(([out, z]) => [sin * out + cos * 0.004 * s, cos * out - sin * 0.004 * s, z] as const).slice()[s > 0 ? 'toReversed' : 'slice']());
      });
    });
  }
  return shape.done('target');
});

export const targetPaint = (ring: string, feather = ring) => [{ color: '#F5F2EA' }, { color: ring }, { color: '#FFC22E' }, { color: '#B98350' }, { color: '#D8DEE5' }, { color: feather }];
