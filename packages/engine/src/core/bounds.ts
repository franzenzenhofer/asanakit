/** The smallest box around a set of points. A set without points has none, so that is an error. */
import type { Bounds, Bounds3 } from './types.js';
import type { Vec2 } from './vec2.js';
import type { Vec3 } from './vec3.js';

/** Every picture asks a few times, so it is one way through the points and not a list for each side. */
const rangeOf = (points: readonly (Vec2 | Vec3)[], axis: 0 | 1 | 2): readonly [min: number, max: number] => {
  if (points.length === 0) throw new Error('No points, so there is nothing to put bounds around');
  let [min, max] = [Infinity, -Infinity];
  for (const point of points) {
    const value = point[axis] as number;
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return [min, max];
};

export const boundsOfPoints = (points: readonly (Vec2 | Vec3)[]): Bounds => {
  const [[minX, maxX], [minY, maxY]] = [rangeOf(points, 0), rangeOf(points, 1)];
  return { minX, maxX, minY, maxY };
};

export const boundsOfPoints3 = (points: readonly Vec3[]): Bounds3 => {
  const [minZ, maxZ] = rangeOf(points, 2);
  return { ...boundsOfPoints(points), minZ, maxZ };
};
