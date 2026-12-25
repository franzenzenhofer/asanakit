import { radToDeg } from '@asanakit/core/angles.js';
import { len3, sub3, type Vec3 } from '@asanakit/core/vec3.js';

export interface Aim {
  readonly azimuth: number;
  readonly elevation: number;
}

/** Below this the finger is on the joint itself and says no direction. */
const NEAR = 1e-6;

/** The world direction, in whole degrees, from the start of a pulled bone to the finger. */
export const aimOf = ({ pivot, target }: { readonly pivot: Vec3; readonly target: Vec3 }): Aim | null => {
  const [x, y, z] = sub3(target, pivot);
  const length = len3([x, y, z]);
  if (length < NEAR) return null;
  return {
    azimuth: Math.round(radToDeg(Math.atan2(x, z))),
    elevation: Math.round(radToDeg(Math.asin(y / length))),
  };
};
