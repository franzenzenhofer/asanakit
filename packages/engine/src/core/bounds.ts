/** The smallest box around a set of points. A set without points has none, so that is an error. */
import type { Bounds, Bounds3 } from './types.js';
import type { Vec2 } from './vec2.js';
import type { Vec3 } from './vec3.js';

const rangeOf = (values: readonly number[]): readonly [min: number, max: number] => {
  if (values.length === 0) throw new Error('No points, so there is nothing to put bounds around');
  return [Math.min(...values), Math.max(...values)];
};

export const boundsOfPoints = (points: readonly (Vec2 | Vec3)[]): Bounds => {
  const [minX, maxX] = rangeOf(points.map(([x]) => x));
  const [minY, maxY] = rangeOf(points.map(([, y]) => y));
  return { minX, maxX, minY, maxY };
};

export const boundsOfPoints3 = (points: readonly Vec3[]): Bounds3 => {
  const [minZ, maxZ] = rangeOf(points.map(([, , z]) => z));
  return { ...boundsOfPoints(points), minZ, maxZ };
};
