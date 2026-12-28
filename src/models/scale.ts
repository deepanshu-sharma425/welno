import { HALF, lettering } from './letters.ts';
import { circle, kept, polygon, Shape, type Vec } from './mesh.ts';

const [GLASS, STEEL, SCREEN, DIGITS, PRINTS] = [0, 1, 2, 3, 4];
const TOP = 0.1;
/** Where the screen is, and half its size. */
const [FAR, WIDE, DEEP] = [-0.56, 0.54, 0.2];

/** A bathroom scale lying flat, with a weight on its screen. */
export const scale = kept((text: string, unit: string) => {
  const shape = new Shape();
  const square = polygon(4, 0.32, Math.PI / 4, 8);
  // Half a side is 0.9.
  const side = 0.9 / Math.cos(Math.PI / 4);
  shape.finish = 'metal';
  shape.part = STEEL;
  shape.turn([[-0.06, 0, 0, 0.4], [-0.06, side - 0.09, 0.03, 0.6], [0.03, side - 0.01, 0.03], [0.05, side - 0.03]], square, { axis: 'y' });
  shape.finish = 'rubber';
  shape.part = GLASS;
  shape.turn([[0.045, side - 0.02], [TOP, side - 0.02, 0.02], [TOP, 0]], square, { axis: 'y' });

  // The prints of two feet, a little turned out.
  shape.part = PRINTS;
  for (const mirror of [false, true]) {
    shape.mirror = mirror;
    const place = (x: number, z: number, y: number): Vec => [0.34 + x * 0.985 - z * 0.17, y, 0.27 + z * 0.985 + x * 0.17];
    shape.sheet(5, 40, (r, c) => {
      const [t, a] = [0.004 + (r / 5) * 0.996, -(c / 40) * Math.PI * 2];
      const along = Math.cos(a);
      // Wide at the ball, narrow in the arch on the inside, round at the heel.
      const across = Math.sin(a) * (0.145 - 0.04 * along) * (Math.sin(a) < 0 ? 1 - 0.4 * Math.exp(-(((along - 0.25) / 0.45) ** 2)) : 1);
      return place(across * t, along * 0.36 * t, TOP + 0.012 * (1 - t ** 6));
    }, () => 1, () => PRINTS);
    [[-0.115, 0.062], [-0.02, 0.046], [0.05, 0.042], [0.11, 0.037], [0.16, 0.031]].forEach(([x, radius], i) => {
      const [px, , pz] = place(x, -0.435 + i * i * 0.0085, 0);
      shape.dot(px, TOP, pz, 0, 1, 0, radius, 0.012);
    });
  }
  shape.mirror = false;

  // The screen, and what it says.
  shape.finish = 'paint';
  shape.part = SCREEN;
  shape.face(circle(32).slice(0, -1).map(({ x, y }): Vec => {
    const corner = 0.09;
    return [Math.sign(Math.round(x * 1e6) || 1) * (WIDE - corner) + x * corner, TOP + 0.004, FAR - (Math.sign(Math.round(y * 1e6) || 1) * (DEEP - corner) + y * corner)];
  }));
  shape.finish = 'bead';
  shape.part = DIGITS;
  const write = (words: string, size: number, x: number, z: number) => shape.print(lettering(words).strokes, HALF, 0.05, (a, b, up) => [x + a * size, TOP + 0.007 + up * size, z - b * size]);
  const [number, name] = [lettering(text).width, lettering(unit).width];
  const [small, gap] = [0.1, 0.06];
  const size = Math.min(0.25, (WIDE * 2 - 0.18 - gap - name * small) / number);
  const all = number * size + gap + name * small;
  write(text, size, -all / 2 + (number * size) / 2, FAR);
  write(unit, small, all / 2 - (name * small) / 2, FAR + (size - small) / 2);
  return shape.done(`scale ${text} ${unit}`);
});

export const scalePaint = (accent: string) => [{ color: '#C6CCD2' }, { color: '#9BA4AD' }, { color: '#0B0D10' }, { color: accent, fill: 1 }, { color: '#7E8892' }];
