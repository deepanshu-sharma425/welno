import { HALF, lettering } from './letters.ts';
import { circle, type Shape } from './mesh.ts';

/** A trophy fills in this many levels, from the foot up. Part n is the nth level. */
export const LEVELS = 15;
/** Then come the base, what's written on it, a second colour, and one that stands out. */
export const [BASE, NAME, TRIM, BRIGHT] = [15, 16, 17, 18];
export const [BOTTOM, TOP] = [-0.86, 1.1];
export const levelAt = (y: number) => Math.min(Math.max(Math.floor(((y - BOTTOM) / (TOP - BOTTOM)) * LEVELS), 0), LEVELS - 1);
/** Colours for something that has the parts of a trophy, but nothing to fill. */
export const plain = (metal: string, trim: string, bright: string) =>
  [...Array.from({ length: LEVELS }, () => ({ color: metal })), { color: '#3E4046' }, { color: metal }, { color: trim }, { color: bright, fill: 1 }];
/** For whatever fills up with the trophy. */
export const bands = { cuts: Array.from({ length: LEVELS - 1 }, (_, i) => BOTTOM + ((i + 1) / LEVELS) * (TOP - BOTTOM)), partAt: levelAt };

/** The stepped base that trophies stand on, with something written on the front and back. */
export function stand(shape: Shape, text: string) {
  shape.finish = 'rubber';
  shape.part = BASE;
  shape.turn([[-1.12, 0], [-1.12, 0.6, 0.012, 0.6], [-1.075, 0.6, 0.012], [-1.07, 0.55, 0.01, 0.7], [-0.9, 0.52, 0.014], [-0.875, 0.48, 0.01], [-0.875, 0, 0, 0.5]], circle(60), { axis: 'y' });
  shape.part = NAME;
  shape.finish = 'paint';
  const { width, strokes } = lettering(text);
  // Short numbers are a little larger.
  const size = Math.min(0.13, 0.42 / width);
  for (const side of [1, -1]) {
    // The base leans in towards the top, and the letters follow it round.
    shape.print(strokes, HALF, 0.004, (x, y, up) => {
      const radius = 0.5355 - y * size * 0.177 + up;
      const a = (x * size) / 0.5355;
      return [Math.sin(a) * radius * side, -0.985 + y * size + up * 0.17, Math.cos(a) * radius * side];
    });
  }
  shape.finish = 'metal';
}
/** A round foot in the middle of it, with whatever comes up out of it. */
export const foot = (shape: Shape, ...stem: [y: number, out: number, round?: number, open?: number][]) =>
  shape.turn([[-0.88, 0.42, 0, 0.5], [-0.84, 0.42, 0.012], [-0.82, 0.35, 0.03, 0.8], ...stem], circle(44), { axis: 'y', ...bands });
