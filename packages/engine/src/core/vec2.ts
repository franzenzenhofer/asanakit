/**
 * 2D points and vectors, in plain numbers of double precision.
 *
 * Conventions:
 *  - math coordinates: x right, y up, angles in degrees CCW from +x
 *  - points are plain `[x, y]` tuples, and no function changes one it is given
 *  - the single y-flip into SVG space happens in the renderer's projection step
 *  - lengths come from Math.sqrt, which is exact to the last bit on every machine; Math.hypot is not
 */
import { degToRad, radToDeg } from './angles.js';

export type Vec2 = readonly [number, number];

export const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];

export const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];

export const scale = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k];

export const dot = (a: Vec2, b: Vec2): number => a[0] * b[0] + a[1] * b[1];

export const len = (a: Vec2): number => Math.sqrt(dot(a, a));

export const dist = (a: Vec2, b: Vec2): number => len(sub(b, a));

export const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];

export const fromPolar = (angleDeg: number, length: number): Vec2 => {
  const r = degToRad(angleDeg);
  return [Math.cos(r) * length, Math.sin(r) * length];
};

export const angleOf = (a: Vec2): number => radToDeg(Math.atan2(a[1], a[0]));

/**
 * Unit vector perpendicular to a->b, rotated +90 degrees (to its left). Zero when a and b are one point: in a picture
 * two landmarks may lie exactly behind one another, and what is set off sideways from such a line stays where it is.
 */
export const normalLeft = (a: Vec2, b: Vec2): Vec2 => {
  const d = sub(b, a);
  const l = len(d);
  return l === 0 ? [0, 0] : [-d[1] / l, d[0] / l];
};

/**
 * Interior angle at `b` formed by the segments b->a and b->c, in [0, 180].
 * This is how anatomy reports joint angles: 180 = fully extended limb.
 * It is 0 where a segment points at the camera and so has no length in the picture.
 */
export const interiorAngle = (a: Vec2, b: Vec2, c: Vec2): number => {
  const [u, v] = [sub(a, b), sub(c, b)];
  const lengths = len(u) * len(v);
  if (lengths === 0) return 0;
  return radToDeg(Math.acos(Math.min(1, Math.max(-1, dot(u, v) / lengths))));
};
