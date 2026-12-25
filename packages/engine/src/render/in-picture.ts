import type { Vec2 } from '../core/vec2.js';
import type { Vec3 } from '../core/vec3.js';
import { viewProjector } from './camera.js';
import type { RenderContext } from './context.js';

/** Where a point in space lies in the picture. */
export const pictureProjector = ({ skeleton, proj }: RenderContext): ((point: Vec3) => Vec2) => {
  const toView = viewProjector(skeleton.camera);
  return (point) => {
    const [x, y] = toView(point);
    return proj.p([x, y]);
  };
};
