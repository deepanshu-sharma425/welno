import { circle, kept, Shape } from './mesh.ts';

const [BODY, LOW, HIGH] = [0.47, -1.08, 0.5];

/** Part 0 is the glass and the water in it, 1 the cap, 2 the lines on it and 3 the ring under the cap. */
export const bottlePaint = (full: number, accent: string) => [{ color: '#3E9BFF', fill: full }, { color: '#3A3D43' }, { color: '#FFFFFF' }, { color: accent }];

/** A drinking bottle with a line for each of `glasses`. */
export const bottle = kept((glasses: number) => {
  const shape = new Shape();
  const [round, fine] = [circle(48), circle(64)];
  shape.finish = 'glass';
  shape.turn([[-1.2, 0, 0, 0.6], [-1.2, 0.4, 0.05], [-1.17, BODY, 0.06], [HIGH, BODY, 0.02], [0.66, BODY - 0.03, 0.12], [0.86, 0.235, 0.12], [0.95, 0.23]], fine, { axis: 'y' });

  shape.part = 1;
  shape.finish = 'rubber';
  shape.turn([[0.93, 0.2, 0, 0.5], [0.93, 0.285, 0.012], [0.96, 0.3, 0.012], [1.13, 0.29, 0.03], [1.17, 0.24, 0.03], [1.175, 0]], round, { axis: 'y' });
  // Ridges to turn it by.
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    for (const y of [0.985, 1.025, 1.065, 1.105]) shape.dot(Math.sin(a) * 0.294, y, Math.cos(a) * 0.294, Math.sin(a), 0, Math.cos(a), 0.016, 0.008);
  }
  shape.part = 3;
  shape.finish = 'metal';
  shape.turn([[0.88, 0.22, 0, 0.6], [0.885, 0.262, 0.008], [0.925, 0.262, 0.008], [0.93, 0.22, 0, 0.6]], round, { axis: 'y' });

  shape.part = 2;
  shape.finish = 'paint';
  for (const side of [1, -1]) {
    for (let i = 1; i <= glasses; i++) {
      const y = LOW + ((HIGH - LOW) * i) / glasses;
      const half = i % 2 ? 0.07 : 0.12;
      shape.print([[[-half, 0], [0, 0], [half, 0]]], 0.009, 0.004, (x, up, out) => {
        const a = x / BODY;
        return [Math.sin(a) * (BODY + out) * side, y + up, Math.cos(a) * (BODY + out) * side];
      });
    }
  }
  return { ...shape.done(`bottle ${glasses}`), bowl: { low: LOW, high: HIGH, wide: () => BODY - 0.015 } };
});
