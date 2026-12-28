import { circle, kept, Shape, type Vec } from './mesh.ts';
import { BASE, BRIGHT, foot, LEVELS, levelAt, NAME, stand } from './stand.ts';

type Tongue = { /** Which way it stands from the middle, how far away, and how far it winds round on its way up. */ round: number; out: number; wind: number; from: number; tall: number; wide: number };

/** One tongue of fire: full below, with a long tip that is swept round by the wind. */
function tongue(shape: Shape, { round, out, wind, from, tall, wide }: Tongue, partAt: (y: number) => number, [rows, columns] = [26, 24]) {
  shape.sheet(rows, columns, (r, c): Vec => {
    const t = 0.004 + (r / rows) * 0.992;
    const a = (c / columns) * Math.PI * 2;
    // Widest a quarter of the way up.
    const radius = wide * 1.7 * t ** 0.46 * Math.max(1 - t, 0) ** 1.08;
    // It bulges out, and then its tip comes back in.
    const away = out * (0.75 + 0.7 * Math.sin(t * Math.PI * 0.8) - 0.35 * t);
    const side = wind * (t ** 2 - 0.25 * Math.sin(t * Math.PI));
    const [x, z] = [side + Math.sin(a) * radius, away + Math.cos(a) * radius];
    return [x * Math.cos(round) + z * Math.sin(round), from + tall * t, z * Math.cos(round) - x * Math.sin(round)];
  }, () => 1, partAt);
}

/** The fire itself, from the ground up: a tall tongue with others around it, and bright ones in between. */
export function fire(shape: Shape, from: number, tall: number) {
  const k = tall / 1.95;
  const add = (t: Tongue, partAt: (y: number) => number, fine?: [number, number]) =>
    tongue(shape, { round: t.round, wind: t.wind * k, out: t.out * k, from: from + t.from * k, tall: t.tall * k, wide: t.wide * k }, partAt, fine);
  shape.finish = 'metal';
  add({ round: 0, out: 0.02, wind: 0.26, from: 0, tall: 1.95, wide: 0.46 }, levelAt, [34, 36]);
  [1.24, 0.98, 1.34, 1.06, 1.16].forEach((high, i) => add({ round: (i / 5) * Math.PI * 2 + 0.5, out: 0.3, wind: 0.24, from: 0.03, tall: high, wide: 0.31 }, levelAt));
  shape.finish = 'bead';
  [0.7, 0.86, 0.66, 0.8, 0.74].forEach((high, i) => add({ round: ((i + 0.5) / 5) * Math.PI * 2 + 0.5, out: 0.42, wind: 0.16, from: 0.05, tall: high, wide: 0.19 }, () => BRIGHT, [18, 18]));
}

/** A flame on a stand. */
export const flame = kept((text: string) => {
  const shape = new Shape();
  stand(shape, text);
  foot(shape, [-0.8, 0.28, 0.02, 0.6], [-0.78, 0, 0, 0.5]);
  fire(shape, -0.86, 1.97);
  return shape.done(`flame ${text}`);
});

/** A log from one place to another, with its rings on the ends. */
function log(shape: Shape, [ax, ay, az]: Vec, [bx, by, bz]: Vec, thick: number) {
  const l = Math.hypot(bx - ax, by - ay, bz - az);
  const [dx, dy, dz] = [(bx - ax) / l, (by - ay) / l, (bz - az) / l];
  // Two directions across it.
  const flat = Math.hypot(dx, dz);
  const [sx, sz] = [dz / flat, -dx / flat];
  const [ux, uy, uz] = [dy * sz, dz * sx - dx * sz, -dy * sx];
  const at = (t: number, a: number, r: number): Vec => {
    const [cos, sin] = [Math.cos(a) * r, Math.sin(a) * r];
    return [ax + (bx - ax) * t + sx * cos + ux * sin, ay + (by - ay) * t + uy * sin, az + (bz - az) * t + sz * cos + uz * sin];
  };
  const bark = (a: number, t: number) => thick * (1 + 0.05 * Math.sin(a * 7 + t * 5) + 0.03 * Math.sin(a * 12));
  shape.finish = 'rubber';
  shape.sheet(5, 28, (r, c) => at(r / 5, -(c / 28) * Math.PI * 2, bark((c / 28) * Math.PI * 2, r / 5)), () => 1, () => BASE);
  shape.part = NAME;
  for (const end of [0, 1]) shape.face(circle(20).slice(0, -1).map((_, i) => at(end ? 1.004 : -0.004, ((end ? -1 : 1) * i * Math.PI) / 10, thick * 0.93)));
}

/** A fire on crossed logs. */
export const campfire = kept(() => {
  const shape = new Shape();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    log(shape, [Math.sin(a) * 0.76, -1.06, Math.cos(a) * 0.76], [-Math.sin(a) * 0.16, -0.8 + i * 0.02, -Math.cos(a) * 0.16], 0.1);
  }
  fire(shape, -0.95, 2.1);
  return shape.done('campfire');
});

/** Yellow at the bottom, red at the tips. It burns as high as `full`, from 0 to 1. */
export const campfirePaint = (full: number) => {
  const mix = (from: number[], to: number[], t: number) => `#${from.map((v, i) => Math.round(v + (to[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
  const [low, middle, tip] = [[255, 205, 80], [255, 132, 28], [236, 44, 34]];
  return [
    ...Array.from({ length: LEVELS }, (_, i) => {
      const t = i / (LEVELS - 1);
      return i < Math.round(full * LEVELS) ? { color: t < 0.5 ? mix(low, middle, t * 2) : mix(middle, tip, t * 2 - 1), glow: 1.1 } : { color: '#8E9398', glow: 0.5 };
    }),
    { color: '#6A4A33' }, { color: '#C99A68' }, { color: '#FFFFFF' }, { color: '#FFD45C', fill: full > 0 ? 1 : 0 },
  ];
};
