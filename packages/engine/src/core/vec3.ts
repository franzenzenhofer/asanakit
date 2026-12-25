/**
 * 3D points and vectors, in plain numbers of double precision.
 *
 * Conventions:
 *  - math coordinates: x = the figure's anatomical left, y = up, z = the
 *    direction the figure faces in anatomical neutral (toward the front camera)
 *  - points are plain `[x, y, z]` tuples, and no function changes one it is given
 *  - lengths come from Math.sqrt, which is exact to the last bit on every machine; Math.hypot is not
 */
import { radToDeg } from './angles.js';

export type Vec3 = readonly [number, number, number];

export const add3 = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export const scale3 = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];

export const dot3 = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const cross3 = ([ax, ay, az]: Vec3, [bx, by, bz]: Vec3): Vec3 =>
  [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];

export const len3 = (a: Vec3): number => Math.sqrt(dot3(a, a));

export const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 =>
  [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];

export const midpoint3 = (a: Vec3, b: Vec3): Vec3 => lerp3(a, b, 0.5);

/** The vector of length 1 in the same direction. The zero vector has none: whoever may meet it has to say what then. */
export const normalize3 = (a: Vec3): Vec3 => {
  const length = len3(a);
  if (!(length > 0 && length < Infinity)) throw new Error(`The vector [${a.join(', ')}] has no direction`);
  return scale3(a, 1 / length);
};

/**
 * The angle at `b` between the ways to `a` and to `c`, from 0 to 180 degrees. This is how anatomy reports joint angles:
 * 180 is a limb that is stretched out. Null where `a` or `c` is the same point as `b`, because then there is no angle.
 */
export const interiorAngle3 = (a: Vec3, b: Vec3, c: Vec3): number | null => {
  const [u, v] = [sub3(a, b), sub3(c, b)];
  if (len3(u) === 0 || len3(v) === 0) return null;
  // Not the arc cosine: it loses half of the digits near 0 and 180.
  return radToDeg(Math.atan2(len3(cross3(u, v)), dot3(u, v)));
};
