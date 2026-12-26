/** Round parts of the body in space, and how far they reach. */
import type { BodyPart, EllipsoidRadii } from './body.js';
import { bodyPoint } from './body.js';
import { conjugateQuat, type Quat, QUAT_IDENTITY, rotateVec3 } from './quat.js';
import type { BoneSegment } from './types.js';
import { add3, dot3, len3, scale3, type Vec3 } from './vec3.js';

export interface Ellipsoid {
  readonly centre: Vec3;
  /** The frame of the radii: `side` lies along x, `up` along y, `front` along z. */
  readonly orientation: Quat;
  /** In the units of the room, like the centre: the fractions of stature of the body table times the scale of the figure. */
  readonly radii: EllipsoidRadii;
}

export const scaledRadii = ({ side, up, front }: EllipsoidRadii, scale: number): EllipsoidRadii =>
  ({ side: side * scale, up: up * scale, front: front * scale });

/** A ball is the same from all sides, so its frame does not matter. */
export const ballAt = (centre: Vec3, radius: number): Ellipsoid =>
  ({ centre, orientation: QUAT_IDENTITY, radii: { side: radius, up: radius, front: radius } });

/** A part of a hand or a foot, on its solved bone in a figure of the given scale. */
export const partOnBone = (bone: BoneSegment, { at, radii }: BodyPart, scale: number): Ellipsoid =>
  ({ centre: bodyPoint(bone, at, scale), orientation: bone.orientation, radii: scaledRadii(radii, scale) });

/** Where the surface is touched by a plane that comes from outside against the direction, a vector of length 1. */
const touchOf = ({ centre, orientation, radii: { side, up, front } }: Ellipsoid, direction: Vec3): Vec3 => {
  const [x, y, z] = rotateVec3(conjugateQuat(orientation), direction);
  const reach = len3([x * side, y * up, z * front]);
  // An ellipsoid without any size is its centre.
  if (reach === 0) return centre;
  return add3(centre, rotateVec3(orientation, scale3([x * side ** 2, y * up ** 2, z * front ** 2], 1 / reach)));
};

/** Ellipsoids that reach equally far, up to a billionth, do so on every machine: then the first one counts. */
const SAME_REACH = 1e-9;

/**
 * The outermost point in a direction of everything that lies between these ellipsoids. The points for all directions are
 * the surface of that body (https://en.wikipedia.org/wiki/Support_function).
 */
export const touchPoint = (ellipsoids: readonly Ellipsoid[], direction: Vec3): Vec3 => {
  const [first, ...others] = ellipsoids.map((one) => touchOf(one, direction));
  if (first === undefined) throw new Error('No ellipsoids, so there is no surface');
  return others.reduce((best, point) => (dot3(point, direction) > dot3(best, direction) + SAME_REACH ? point : best), first);
};

const DOWN: Vec3 = [0, -1, 0];

export const lowestHeight = (ellipsoids: readonly Ellipsoid[]): number => touchPoint(ellipsoids, DOWN)[1];
