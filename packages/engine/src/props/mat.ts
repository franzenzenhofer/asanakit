/**
 * The mat lies on the floor at its own world position `at` = [x, z]. It is furniture: it does NOT follow the body,
 * because a mat does not slide across the room when you raise an arm. `length` runs along z, the way the practice
 * faces, `width` across it, and `yaw` turns the whole mat. `y` is the TOP, which the figure stands on, so the slab
 * reaches down from there by `thickness`.
 */
import { axisAngleDeg } from '../core/quat.js';
import { boxTop, pointOnBox, type Box, type Polygon } from './primitives.js';
import type { PropModule, PropOf } from './shapes.js';

/** The arrow that points to the front of the mat, as fractions of its width and of half its length. */
const ARROW = { halfWidth: 0.15, tip: 0.94, base: 0.79 } as const;

/** How far the arrow lies above the top, in thicknesses of the mat. In one plane with the top it would flicker. */
const ARROW_LIFT = 0.08;

const slabOf = ({ at: [x, z], y, width, length, thickness, yaw }: PropOf<'mat'>): Box => ({
  kind: 'box',
  centre: [x, y - thickness / 2, z],
  size: [width, thickness, length],
  turn: axisAngleDeg([0, 1, 0], yaw),
});

const arrowOn = (slab: Box): Polygon => {
  const [width, thickness, length] = slab.size;
  const side = width * ARROW.halfWidth;
  const up = thickness * (0.5 + ARROW_LIFT);
  const base = (length / 2) * ARROW.base;
  return {
    kind: 'polygon',
    corners: [
      pointOnBox(slab, [-side, up, base]),
      pointOnBox(slab, [side, up, base]),
      pointOnBox(slab, [0, up, (length / 2) * ARROW.tip]),
    ],
  };
};

/**
 * A picture shows the top alone. A mat is about a centimetre thick: from a camera at eye level it is one line, and its
 * other faces would only draw that line again. The arrow is for the 3D model, where one can lose one's bearings.
 */
export const matShapes: PropModule<'mat'> = (prop) => {
  const slab = slabOf(prop);
  return { drawn: [boxTop(slab)], solid: [slab, arrowOn(slab)] };
};
