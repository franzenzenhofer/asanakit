/** The outline of a solid that bulges everywhere: once round the outermost of its points in the picture. */
import type { Vec2 } from '../core/vec2.js';

/** Above the rounding of projected points (`snapView`), far below the bend between two points of a circle. */
const STRAIGHT = 1e-9;

/** More than zero when the way from a over b to c bends to the left. */
const bend = (a: Vec2, b: Vec2, c: Vec2): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** From the first point to the last along one side. A point where the way does not bend to the left is left out again. */
const alongOneSide = (points: readonly Vec2[]): Vec2[] => {
  const side: Vec2[] = [];
  for (const point of points) {
    while (side.length > 1 && bend(side.at(-2) as Vec2, side.at(-1) as Vec2, point) <= STRAIGHT) side.pop();
    side.push(point);
  }
  return side;
};

/** Counted against the clock, from the leftmost point on. This is the convex hull by Andrew's monotone chain. */
export const silhouette = (points: readonly Vec2[]): Vec2[] => {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const below = alongOneSide(sorted);
  const above = alongOneSide(sorted.reverse());
  return [...below.slice(0, -1), ...above.slice(0, -1)];
};
