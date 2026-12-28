import { kept, Shape } from './mesh.ts';
import { bands, foot, stand } from './stand.ts';

/** A lightning bolt that has struck its stand. */
export const bolt = kept((text: string) => {
  const shape = new Shape();
  stand(shape, text);
  foot(shape, [-0.74, 0.16, 0.04], [-0.66, 0.13, 0.03], [-0.64, 0, 0, 0.6]);
  shape.plate([[0.02, 1.14], [-0.54, 0.12], [-0.13, 0.12], [-0.03, -0.78], [0.54, 0.4], [0.13, 0.4], [0.5, 1.14]], 0.18, 0.085, bands);
  return shape.done(`bolt ${text}`);
});
