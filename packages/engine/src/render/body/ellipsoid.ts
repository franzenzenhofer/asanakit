import type { Ellipsoid } from '../../core/ellipsoid.js';
import { rotateVec3 } from '../../core/quat.js';
import { sub, type Vec2 } from '../../core/vec2.js';
import { add3, type Vec3 } from '../../core/vec3.js';
import type { RenderContext } from '../context.js';
import { pictureProjector } from '../in-picture.js';
import type { Oval } from './hull.js';

/** An ellipsoid as the camera sees it. */
export const ovalOf = ({ centre, orientation, radii }: Ellipsoid, ctx: RenderContext): Oval => {
  const inPicture = pictureProjector(ctx);
  const middle = inPicture(centre);
  const halfAxis = (atRest: Vec3): Vec2 => sub(inPicture(add3(centre, rotateVec3(orientation, atRest))), middle);
  const { side, up, front } = radii;
  return { centre: middle, halfAxes: [halfAxis([side, 0, 0]), halfAxis([0, up, 0]), halfAxis([0, 0, front])] };
};
