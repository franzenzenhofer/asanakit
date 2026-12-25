/**
 * Taking convex shapes out of a convex shape, without a library for it: the outline is laid down once in its own direction,
 * and what has to go once more in the other direction. SVG fills where the outlines wind round a point (the fill rule
 * nonzero, https://www.w3.org/TR/SVG2/painting.html#WindingRule), and there they cancel out. So the hole is a real one on
 * every ground, and it stays one where several parts of a path lie over each other, as long as it is taken out of each.
 */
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

/** How far to the right of the way from `a` to `b` a point lies, times the length of that way. Inside is on the right. */
export const inward = (a: Vec2, b: Vec2, point: Vec2): number =>
  (b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]);

/** What lies on the right of the line through `a` and `b`. */
const rightOf = (corners: Corners, a: Vec2, b: Vec2): Corners => {
  if (corners.every((corner) => inward(a, b, corner) >= 0)) return corners;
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

const boxIsIn = (inner: Bounds, outer: Bounds): boolean =>
  inner.minX >= outer.minX - SAME_EDGE && inner.maxX <= outer.maxX + SAME_EDGE && inner.minY >= outer.minY - SAME_EDGE && inner.maxY <= outer.maxY + SAME_EDGE;

/** Two edges this close, in picture units, are one. */
const SAME_EDGE = 1e-6;

const holds = ({ corners }: Outline, point: Vec2): boolean => {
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

/** Without the shapes that lie in another one. Of two that are the same the first one stays. */
const outermost = (shapes: readonly Outline[]): Outline[] =>
  shapes.filter((shape, i) => !shapes.some((other, j) => j !== i && isIn(shape, other) && (j < i || !isIn(other, shape))));

/**
 * The outlines to fill as one path for `outline` without `holes`, none if nothing is left of it. Where two holes overlap,
 * the overlap may be taken out only once, so each hole is taken out without the ones before it.
 */
export const without = (outline: Outline, holes: readonly Outline[]): Corners[] => {
  const all = holes.map((hole) => sharedBy(outline, hole)).filter((part) => part !== null);
  if (all.includes(outline)) return [];
  const shared = outermost(all);
  return [
    outline.corners,
    ...shared.flatMap((part, i) => without(part, shared.slice(0, i)).map((corners) => [...corners].reverse())),
  ];
};
