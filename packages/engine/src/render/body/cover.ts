/** Whether a place lies under something that is given by the lines round it. */
import { dist, dot, lerp, sub, type Vec2 } from '../../core/vec2.js';

const distanceToEdge = (place: Vec2, from: Vec2, to: Vec2): number => {
  const way = sub(to, from);
  const square = dot(way, way);
  return dist(place, square === 0 ? from : lerp(from, to, Math.min(Math.max(dot(sub(place, from), way) / square, 0), 1)));
};

/** Whether a line to the right of a place crosses this edge. */
const isCrossed = ([x, y]: Vec2, [ax, ay]: Vec2, [bx, by]: Vec2): boolean => (ay > y) !== (by > y) && x < ax + ((y - ay) / (by - ay)) * (bx - ax);

/** Whether a place is inside these rings, or nearer to one of them than this. A ring in a ring is a hole. */
export const inRings = (place: Vec2, rings: readonly (readonly Vec2[])[], within: number): boolean => {
  let crossings = 0;
  for (const ring of rings) {
    let from = ring.at(-1) as Vec2;
    for (const to of ring) {
      if (distanceToEdge(place, from, to) < within) return true;
      if (isCrossed(place, from, to)) crossings += 1;
      from = to;
    }
  }
  return crossings % 2 === 1;
};

/** The least box round some points. */
interface Box {
  readonly least: Vec2;
  readonly most: Vec2;
}

export const boxOf = (points: readonly (readonly [number, number, ...number[]])[]): Box => {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    [left, right] = [Math.min(left, x), Math.max(right, x)];
    [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
  }
  return { least: [left, top], most: [right, bottom] };
};

/** Whether two boxes touch or are nearer to each other than this. What is farther away covers nothing. */
export const areNear = (a: Box, b: Box, within: number): boolean =>
  a.least[0] <= b.most[0] + within && b.least[0] <= a.most[0] + within && a.least[1] <= b.most[1] + within && b.least[1] <= a.most[1] + within;
