import { circle, kept, Shape } from './mesh.ts';

/** The steps come first. */
const [POLE, FLAG] = [12, 13];
const [LEFT, RIGHT, GROUND, HIGH] = [-1.02, 1.02, -0.98, 0.42];

/** A staircase with a flag at the top. */
export const stairs = kept((steps: number) => {
  const shape = new Shape();
  [shape.size, shape.up] = [0.92, -0.06];
  const [wide, tall] = [(RIGHT - LEFT) / steps, (HIGH - GROUND) / steps];
  shape.finish = 'bead';
  for (let i = 0; i < steps; i++) {
    shape.part = i;
    const [from, to, top] = [LEFT + i * wide + 0.012, LEFT + (i + 1) * wide - 0.012, GROUND + (i + 1) * tall];
    const cut = 0.022;
    shape.plate([[from, GROUND], [to, GROUND], [to, top - cut], [to - cut, top], [from + cut, top], [from, top - cut]], 0.4, 0.024);
  }
  const x = RIGHT - wide / 2;
  shape.finish = 'metal';
  shape.part = POLE;
  // Turned around the middle, and then moved to where it stands.
  shape.sheet(1, 12, (r, c) => [x + Math.sin((c / 12) * Math.PI * 2) * 0.018, HIGH + r * 0.72, Math.cos((c / 12) * Math.PI * 2) * 0.018], () => 1, () => POLE);
  shape.ball(x, HIGH + 0.74, 0.034, circle(14), () => POLE);
  shape.finish = 'bead';
  for (const side of [1, -1]) {
    shape.sheet(5, 16, (r, c) => {
      const t = side > 0 ? 1 - c / 16 : c / 16;
      return [x - 0.018 - t * 0.44, HIGH + 0.4 + (r / 5) * 0.29 - t * 0.03, 0.05 * t * Math.sin(t * 7) + 0.004 * side];
    }, () => 1, () => FLAG);
  }
  return shape.done(`stairs ${steps}`);
});

/** How far each step has got, from 0 to 1. The flag is lit at the end. */
export function stairsPaint(steps: number[], accent: string) {
  const mix = (t: number) => `#${[1, 3, 5].map((i) => Math.round(0x48 + (parseInt(accent.slice(i, i + 2), 16) - 0x48) * t).toString(16).padStart(2, '0')).join('')}`;
  return [
    ...Array.from({ length: POLE }, (_, i) => ({ color: mix(steps[i] ? 0.35 + 0.65 * steps[i] : 0), fill: 1 })),
    { color: '#D5D9DD' }, { color: steps.every((s) => s >= 1) ? accent : '#F2F4F6', fill: 1 },
  ];
}
