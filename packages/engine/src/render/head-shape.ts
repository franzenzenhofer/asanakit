/**
 * The head as the camera sees it: an ellipsoid laid flat into the picture.
 *
 * Its half axes end at the left ear, at the crown and at the face. Measured in these half axes the head is
 * a ball: every point of its surface is a unit vector [ear, crown, face], and the picture shows it at
 * centre + ear * axis + crown * axis + face * axis. All shapes below follow from that, for any camera.
 */
import { type EllipsoidRadii, HEAD_RADII } from '../core/body.js';
import { scaledRadii } from '../core/ellipsoid.js';
import { headFrame } from '../core/head.js';
import { sub, type Vec2 } from '../core/vec2.js';
import { add3, cross3, len3, normalize3, scale3, type Vec3 } from '../core/vec3.js';
import { viewProjector } from './camera.js';
import type { RenderContext } from './context.js';
import type { Ellipse } from './ellipse.js';
import { pictureProjector } from './in-picture.js';
import type { Style } from './styles.js';

export interface HeadShape {
  readonly centre: Vec2;
  /** The half axes to the left ear, the crown and the face, as they lie in the picture. */
  readonly halfAxes: readonly [Vec2, Vec2, Vec2];
  /** The point of the ball that is nearest to the camera. */
  readonly nearest: Vec3;
}

/** A style says how wide and high its oval is. How deep the head is no oval can say, so the body does. */
export const headRadii = ({ head: { shape, rx, ry } }: Style): EllipsoidRadii =>
  ({ side: rx, up: shape === 'circle' ? rx : ry, front: HEAD_RADII.front });

export const headShape = (ctx: RenderContext): HeadShape => {
  const { skeleton } = ctx;
  const toView = viewProjector(skeleton.camera);
  const inPicture = pictureProjector(ctx);
  const { centre, left, up, forward } = headFrame(skeleton.source);
  const { side, up: height, front: depth } = scaledRadii(headRadii(ctx.style), skeleton.scale);
  const middle = inPicture(centre);
  const halfAxis = (direction: Vec3, radius: number): Vec2 =>
    sub(inPicture(add3(centre, scale3(direction, radius))), middle);

  return {
    centre: middle,
    halfAxes: [halfAxis(left, side), halfAxis(up, height), halfAxis(forward, depth)],
    // A surface that is stretched turns its normals the other way, so this divides where the half axes multiply.
    nearest: normalize3([toView(left)[2] / side, toView(up)[2] / height, toView(forward)[2] / depth]),
  };
};

const pointOf = ({ centre, halfAxes }: HeadShape, onBall: Vec3): Vec2 => {
  const along = (axis: 0 | 1): number => halfAxes.reduce((sum, half, i) => sum + half[axis] * (onBall[i] ?? 0), centre[axis]);
  return [along(0), along(1)];
};

/**
 * The outline of an ellipsoid is an ellipse: the unit circle under the matrix whose square is the sum of
 * the half axes, each multiplied with itself (https://en.wikipedia.org/wiki/Square_root_of_a_2_by_2_matrix).
 * No angle is taken, so nothing jumps where the outline is a circle and has no longest axis.
 */
export const headOutline = ({ centre, halfAxes }: HeadShape): Ellipse => {
  const total = (of: (half: Vec2) => number): number => halfAxes.reduce((sum, half) => sum + of(half), 0);
  const xx = total(([x]) => x * x);
  const xy = total(([x, y]) => x * y);
  const yy = total(([, y]) => y * y);
  const root = Math.sqrt(xx * yy - xy * xy);
  const size = Math.sqrt(xx + yy + 2 * root);
  return { centre, across: [(xx + root) / size, xy / size], down: [xy / size, (yy + root) / size] };
};

const FACE: Vec3 = [0, 0, 1];
const EAR: Vec3 = [1, 0, 0];

/** This close to straight on, the face or the back of the head fills the whole outline. */
const STRAIGHT = 1e-4;

/** Steps along half a circle. Enough that it is round at poster size. */
const ARC_STEPS = 32;

const halfCircle = (from: Vec3, through: Vec3): Vec3[] =>
  Array.from({ length: ARC_STEPS + 1 }, (_, i) => {
    const angle = (Math.PI * i) / ARC_STEPS;
    return add3(scale3(from, Math.cos(angle)), scale3(through, Math.sin(angle)));
  });

/**
 * What the camera sees of the back of the head: the half of the ball away from the face. Its edge is half
 * of the outline, round the back, and half of the circle from ear to ear over the crown. Nothing is left
 * when the head looks straight into the camera.
 */
export const backOfHead = (shape: HeadShape): Vec2[] => {
  const { nearest } = shape;
  const across = cross3(nearest, FACE);
  const isStraight = len3(across) < STRAIGHT;
  if (isStraight && nearest[2] > 0) return [];
  // The outline and the circle from ear to ear meet here and on the opposite side.
  const meeting = isStraight ? EAR : normalize3(across);
  const roundTheBack = halfCircle(meeting, cross3(nearest, meeting));
  const overTheCrown = halfCircle(scale3(meeting, -1), cross3(FACE, meeting));
  return [...roundTheBack, ...overTheCrown].map((point) => pointOf(shape, point));
};
