import { kept, logo, Shape, type Vec } from './mesh.ts';

const [OUTSIDE, INSIDE, LOGO] = [0, 1, 2];
const [TURNS, PITCH, CORE] = [4.25, 0.088, 0.07];
const RADIUS = CORE + TURNS * PITCH;
const [HALF, THICK, FLAT] = [0.98, 0.033, 0.98];
const ROLLED = TURNS * Math.PI * 2;
const GROUND = -0.5;

/** The middle of the mat, from its inner end to the end that lies on the ground, and which way it faces there. */
function along(s: number): { y: number; z: number; ny: number; nz: number } {
  const middle = GROUND + THICK + RADIUS;
  if (s > ROLLED) {
    const far = s - ROLLED;
    return { y: middle - RADIUS, z: -0.28 + far, ny: -1, nz: 0 };
  }
  const a = Math.PI + (ROLLED - s);
  const r = CORE + (s / ROLLED) * TURNS * PITCH;
  return { y: middle + Math.cos(a) * r, z: -0.28 + Math.sin(a) * r, ny: Math.cos(a), nz: Math.sin(a) };
}

/** A yoga mat, half rolled out, with the app's icon on it. */
export const mat = kept(() => {
  const shape = new Shape();
  shape.finish = 'rubber';
  const columns = 190;
  const place = (c: number) => (c / columns) * (ROLLED + FLAT);
  for (const side of [1, -1]) {
    shape.sheet(1, columns, (r, c): Vec => {
      const { y, z, ny, nz } = along(place(c));
      return [(r - 0.5) * 2 * HALF * side, y + ny * THICK * side, z + nz * THICK * side];
    }, (_, c) => (place(c) > ROLLED - Math.PI * 2 ? 1 : 0.35), () => (side > 0 ? OUTSIDE : INSIDE));
    // The edge on this side, where all its turns show.
    shape.sheet(1, columns, (r, c): Vec => {
      const { y, z, ny, nz } = along(place(c));
      const out = (0.5 - r) * 2 * THICK * side;
      return [HALF * side, y + ny * out, z + nz * out];
    }, () => 1, () => OUTSIDE);
  }
  const end = along(ROLLED + FLAT);
  shape.part = OUTSIDE;
  shape.face([[-HALF, end.y - THICK, end.z], [HALF, end.y - THICK, end.z], [HALF, end.y + THICK, end.z], [-HALF, end.y + THICK, end.z]]);
  shape.part = LOGO;
  shape.finish = 'paint';
  for (const [x, y] of logo) shape.dot(x * 0.085, end.y + THICK, 0.38 - y * 0.085, 0, 1, 0, 0.034, 0.008);
  return shape.done('mat');
});

export const matPaint = (color: string) => [{ color }, { color: '#3C4046' }, { color }];
