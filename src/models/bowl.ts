import { circle, kept, Shape, type Vec } from './mesh.ts';

const [BOWL, BAND, LEAF, RICE, TOMATO, EGG, YOLK, PEEL, FLESH, CARROT] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** A bowl of rice, egg, tomato, cucumber and carrot on green leaves. */
export const bowl = kept(() => {
  const shape = new Shape();
  shape.up = 0.12;
  // The same numbers every time.
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  shape.finish = 'rubber';
  shape.turn([[-0.86, 0], [-0.86, 0.4, 0.02], [-0.79, 0.42, 0.02], [-0.76, 0.38, 0.02], [-0.6, 0.66, 0.12], [-0.25, 0.96, 0.2], [0.13, 1.08, 0.02], [0.17, 1.065, 0.02], [0.13, 1.02, 0.02], [-0.2, 0.86, 0.1], [-0.4, 0.6]], circle(80), {
    axis: 'y', cuts: [-0.16, -0.02], partAt: (y) => (y > -0.16 && y < -0.02 ? BAND : BOWL),
  });

  // Curly leaves all round the edge.
  shape.part = LEAF;
  shape.sheet(16, 132, (r, c) => {
    // Not quite to the middle, where a sheet would have no side to face.
    const t = 1 - r / 16.1;
    const a = (c / 132) * Math.PI * 2;
    const out = t * 1.03;
    return [Math.sin(a) * out, 0.04 + 0.13 * t * t + 0.05 * t ** 3 * Math.sin(a * 17) + 0.025 * t * Math.cos(a * 9 + r * 0.6), Math.cos(a) * out];
  }, (r) => 0.6 + 0.4 * (r / 16), () => LEAF);

  // A mound of rice, with loose grains on it.
  shape.part = RICE;
  const [rx, rz] = [-0.38, -0.26];
  shape.block([rx, 0.06, rz], [0.5, 0.3, 0.46], 2.3, [20, 40]);
  for (let i = 0; i < 190; i++) {
    const [a, up] = [random() * Math.PI * 2, Math.acos(1 - random() * 0.93)];
    const at: Vec = [rx + Math.sin(a) * Math.sin(up) * 0.5, 0.06 + Math.cos(up) * 0.3, rz + Math.cos(a) * Math.sin(up) * 0.46];
    shape.posed(at, [random() * 0.8, random() * 3, random() * 0.8], () => shape.block([0, 0, 0], [0.052, 0.022, 0.022], 2, [5, 8]));
  }

  // Two halves of an egg.
  for (const [x, z, turn] of [[0.3, -0.44, 0.4], [0.68, -0.1, -0.35]]) {
    shape.posed([x, 0.26, z], [0.6, turn, 0.05], () => {
      shape.part = EGG;
      shape.block([0, 0, 0], [0.27, 0.12, 0.2], 2.5, [18, 36]);
      shape.part = YOLK;
      shape.block([0.035, 0.085, 0], [0.12, 0.068, 0.12], 2, [14, 28]);
    });
  }

  // Slices of cucumber that lean on each other.
  const slice = circle(32);
  for (let i = 0; i < 4; i++) {
    shape.posed([0.02 + i * 0.17, 0.2 + i * 0.012, 0.52 - i * i * 0.028], [0.95, 0.25 + i * 0.16, -0.12], () => {
      shape.part = PEEL;
      shape.turn([[-0.03, 0], [-0.03, 0.2, 0.012], [0.03, 0.2, 0.012], [0.032, 0.17]], slice, { axis: 'y' });
      shape.part = FLESH;
      shape.turn([[0.03, 0.18], [0.034, 0.16, 0.01], [0.034, 0]], slice, { axis: 'y' });
      for (let k = 0; k < 7; k++) shape.dot(Math.sin(k * 0.9) * 0.09, 0.033, Math.cos(k * 0.9) * 0.09, 0, 1, 0, 0.018, 0.006);
    });
  }

  // Small tomatoes, and sticks of carrot.
  shape.part = TOMATO;
  for (const [x, y, z, r] of [[-0.5, 0.24, 0.42, 0.17], [-0.24, 0.22, 0.62, 0.155], [-0.72, 0.2, 0.2, 0.15], [0.12, 0.27, -0.7, 0.15]]) shape.ball(x, y, r, circle(28), () => TOMATO, 0, 18, z);
  shape.part = CARROT;
  for (const [x, y, z, a, b] of [[0.1, 0.22, 0.1, 0.5, 0.12], [0.16, 0.29, 0.06, -0.3, 0.06], [0.08, 0.36, 0.1, 1.1, 0.04]]) shape.posed([x, y, z], [0.1, a, b], () => shape.block([0, 0, 0], [0.26, 0.04, 0.04], 7, [12, 28]));
  return shape.done('bowl');
});

export const bowlPaint = (band: string) => [
  { color: '#F4F1EA' }, { color: band }, { color: '#4FB04A' }, { color: '#FBF8EE' }, { color: '#E8402F' }, { color: '#FFFDF7' }, { color: '#FFB31F' }, { color: '#2F8F45' }, { color: '#CDEBA8' }, { color: '#FF8A2B' },
];
