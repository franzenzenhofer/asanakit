import type { Vec3 } from '@franzenzenhofer/asanakit-engine';

export interface Aim {
  readonly azimuth: number;
  readonly elevation: number;
}

/** Below this the finger is on the joint itself and says no direction. */
const NEAR = 1e-6;

const inDegrees = (radians: number): number => Math.round((radians * 180) / Math.PI);

/** The world direction, in whole degrees, from the start of a pulled bone to the finger. */
export const aimOf = ({ pivot, target }: { readonly pivot: Vec3; readonly target: Vec3 }): Aim | null => {
  const [x, y, z] = [target[0] - pivot[0], target[1] - pivot[1], target[2] - pivot[2]];
  const length = Math.hypot(x, y, z);
  if (length < NEAR) return null;
  return {
    azimuth: inDegrees(Math.atan2(x, z)),
    elevation: inDegrees(Math.asin(y / length)),
  };
};
