import { kept, Shape, type Vec } from './mesh.ts';
import { bands, foot, stand } from './stand.ts';

const [OUT, IN, THICK, MIDDLE] = [0.88, 0.42, 0.075, 0.2];

/** A star with sharp facets, on a stem. */
export const star = kept((text: string) => {
  const shape = new Shape();
  stand(shape, text);
  foot(shape, [-0.72, 0.13, 0.08], [-0.52, 0.07, 0.1], [-0.36, 0.075, 0.05], [-0.3, 0.12, 0.02], [-0.25, 0.12, 0.02], [-0.2, 0.05, 0.02], [-0.18, 0]);
  const tip = (i: number, z: number): Vec => {
    const [r, a] = [i % 2 ? IN : OUT, Math.PI / 2 + (i * Math.PI) / 5];
    return [Math.cos(a) * r, MIDDLE + Math.sin(a) * r, z];
  };
  for (let i = 0; i < 10; i++) {
    shape.face([tip(i, THICK), tip(i + 1, THICK), [0, MIDDLE, 0.31]], bands);
    shape.face([tip(i + 1, -THICK), tip(i, -THICK), [0, MIDDLE, -0.31]], bands);
    shape.face([tip(i, -THICK), tip(i + 1, -THICK), tip(i + 1, THICK), tip(i, THICK)], bands);
  }
  return shape.done(`star ${text}`);
});
