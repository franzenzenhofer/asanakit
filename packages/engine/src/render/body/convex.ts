/** Convex shapes in the picture, each as its corners: whether they are apart, what two of them share, and which lies in which. */
import type { Bounds } from '../../core/types.js';
import { lerp, type Vec2 } from '../../core/vec2.js';

/** The corners of a shape that bulges everywhere, clockwise in the picture. */
export type Corners = readonly Vec2[];

/** The same with the box around it, which tells for most pairs of shapes at once that they are apart. */
export interface Outline {
  readonly corners: Corners;
  readonly box: Bounds;
}

/** Some thousand of these are made for a picture, so the box is found in one walk. */
export const outlineOf = (corners: Corners): Outline => {
  let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, y] of corners) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { corners, box: { minX, maxX, minY, maxY } };
};

/** The same corners clockwise. Two shapes of one path that lie over each other and run round in different ways leave a hole there. */
export const clockwise = (corners: Vec2[]): Vec2[] => {
  const turn = corners.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = corners[(i + 1) % corners.length] as Vec2;
    return sum + x * nextY - y * nextX;
  }, 0);
  return turn < 0 ? corners.toReversed() : corners;
};

/** How far to the right of the way from `a` to `b` a point lies, times the length of that way. Inside is on the right. */
export const inward = (a: Vec2, b: Vec2, point: Vec2): number =>
  (b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]);

const isRightOf = (corners: Corners, a: Vec2, b: Vec2): boolean => {
  for (const corner of corners) if (inward(a, b, corner) < 0) return false;
  return true;
};

/** What lies on the right of the line through `a` and `b`. */
const rightOf = (corners: Corners, a: Vec2, b: Vec2): Corners => {
  if (isRightOf(corners, a, b)) return corners;
  const kept: Vec2[] = [];
  let from = corners.at(-1) as Vec2;
  let before = inward(a, b, from);
  for (const to of corners) {
    const now = inward(a, b, to);
    if (now < 0 !== before < 0) kept.push(lerp(from, to, before / (before - now)));
    if (now >= 0) kept.push(to);
    from = to;
    before = now;
  }
  return kept;
};

/** Whether two boxes have nothing in common, so that what is in them has nothing either. */
export const areApart = (a: Bounds, b: Bounds): boolean =>
  a.maxX <= b.minX || b.maxX <= a.minX || a.maxY <= b.minY || b.maxY <= a.minY;

/** How far the box reaches to the right of the line through `a` and `b`, at the least and at the most: see `inward`. */
const inwardOfBox = (a: Vec2, b: Vec2, { minX, maxX, minY, maxY }: Bounds): readonly [least: number, most: number] => {
  const [x, y] = [b[0] - a[0], b[1] - a[1]];
  const [near, far] = [x * ((x > 0 ? minY : maxY) - a[1]), x * ((x > 0 ? maxY : minY) - a[1])];
  return [near - y * ((y > 0 ? maxX : minX) - a[0]), far - y * ((y > 0 ? minX : maxX) - a[0])];
};

/** What two convex shapes share, or null. One side after the other of the second cuts the first (Sutherland and Hodgman). */
export const sharedBy = (a: Outline, b: Outline): Outline | null => {
  if (areApart(a.box, b.box)) return null;
  let rest = a.corners;
  for (let i = 0; i < b.corners.length; i += 1) {
    const [from, to] = [b.corners[i] as Vec2, b.corners[(i + 1) % b.corners.length] as Vec2];
    const [least, most] = inwardOfBox(from, to, a.box);
    if (most < 0) return null;
    // Most sides pass the whole box by, and then there is nothing to cut.
    if (least >= 0) continue;
    rest = rightOf(rest, from, to);
    if (rest.length < 3) return null;
  }
  return rest === a.corners ? a : outlineOf(rest);
};

/** Whether two convex shapes share anything. A corner of one that lies well inside the other says so without a cut. */
export const isSharing = (a: Outline, b: Outline): boolean =>
  !areApart(a.box, b.box) && (a.corners.some((corner) => isWellInside(b, corner)) || sharedBy(a, b) !== null);

const isWellInside = ({ corners, box }: Outline, point: Vec2): boolean => {
  if (point[0] <= box.minX || point[0] >= box.maxX || point[1] <= box.minY || point[1] >= box.maxY) return false;
  let from = corners.at(-1) as Vec2;
  for (const to of corners) {
    if (inward(from, to, point) <= SAME_EDGE) return false;
    from = to;
  }
  return true;
};

const boxIsIn = (inner: Bounds, outer: Bounds): boolean =>
  inner.minX >= outer.minX - SAME_EDGE && inner.maxX <= outer.maxX + SAME_EDGE && inner.minY >= outer.minY - SAME_EDGE && inner.maxY <= outer.maxY + SAME_EDGE;

/** Two edges this close, in picture units, are one. */
const SAME_EDGE = 1e-6;

export const holds = ({ corners }: Outline, point: Vec2): boolean => {
  let from = corners.at(-1) as Vec2;
  for (const to of corners) {
    if (inward(from, to, point) < -SAME_EDGE) return false;
    from = to;
  }
  return true;
};

/** Whether one convex shape lies in another one as a whole. */
export const isIn = (inner: Outline, outer: Outline): boolean =>
  boxIsIn(inner.box, outer.box) && inner.corners.every((corner) => holds(outer, corner));
