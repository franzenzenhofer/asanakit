/**
 * Round parts of the body as the camera sees them, with their depth: what lies in front at a place of the picture.
 *
 * Everything is in picture units. The third number of a point is its depth, larger is nearer to the camera.
 */
import type { Ellipsoid } from '../../core/ellipsoid.js';
import { rotateVec3 } from '../../core/quat.js';
import type { Vec2 } from '../../core/vec2.js';
import { add3, len3, lerp3, scale3, sub3, type Vec3 } from '../../core/vec3.js';
import { viewProjector } from '../camera.js';
import type { RenderContext } from '../context.js';

/** An ellipsoid in front of the camera: its centre and its three half axes. */
export interface Round {
  readonly centre: Vec3;
  readonly halfAxes: readonly [Vec3, Vec3, Vec3];
  /** Of a ball its radius, otherwise null. */
  readonly ball: number | null;
}

/** From a point in space to its place in the picture and its depth. */
export const depthProjector = ({ skeleton, proj }: RenderContext): ((point: Vec3) => Vec3) => {
  const toView = viewProjector(skeleton.camera);
  return (point) => {
    const [x, y, depth] = toView(point);
    const [across, down] = proj.p([x, y]);
    return [across, down, depth * proj.s];
  };
};

export const roundOf = ({ centre, orientation, radii: { side, up, front } }: Ellipsoid, ctx: RenderContext): Round => {
  const inPicture = depthProjector(ctx);
  const middle = inPicture(centre);
  const halfAxis = (atRest: Vec3): Vec3 => sub3(inPicture(add3(centre, rotateVec3(orientation, atRest))), middle);
  return {
    centre: middle,
    halfAxes: [halfAxis([side, 0, 0]), halfAxis([0, up, 0]), halfAxis([0, 0, front])],
    ball: side === up && up === front ? side * ctx.proj.s : null,
  };
};

/** The half axes of a ball along those of its neighbour. A ball is the same in every frame. */
const axesBeside = (round: Round, other: Round): Round['halfAxes'] => {
  const { ball } = round;
  if (ball === null || other.ball !== null) return round.halfAxes;
  const along = (axis: Vec3): Vec3 => scale3(axis, ball / Math.max(len3(axis), Number.MIN_VALUE));
  return [along(other.halfAxes[0]), along(other.halfAxes[1]), along(other.halfAxes[2])];
};

/** A round part on the way from one to another. All of them together fill what lies between the two. */
export const between = (a: Round, b: Round, share: number): Round => {
  const [from, to] = [axesBeside(a, b), axesBeside(b, a)];
  const axis = (i: 0 | 1 | 2): Vec3 => lerp3(from[i], to[i], share);
  return { centre: lerp3(a.centre, b.centre, share), halfAxes: [axis(0), axis(1), axis(2)], ball: null };
};

/** Where the line of sight through a place of the picture comes out of a part and goes into it: the near depth and the far one. */
export type Passage = readonly [near: number, far: number];

export type PassageAt = (x: number, y: number) => Passage | null;

/** Of a flat oval seen from its edge there is nothing to see. */
const FLAT = 1e-9;

/** How the axes of a round part lie to each other: A times its transpose, for `passageOfRound`. */
const spreadOf = ({ halfAxes: [a, b, c] }: Round) => (i: 0 | 1 | 2, j: 0 | 1 | 2): number => a[i] * a[j] + b[i] * b[j] + c[i] * c[j];

/**
 * From the farthest to the nearest depth that the middle of a passage through this part can have. Of a ball all middles are as
 * deep as its centre. What several parts have together is nowhere in the middle nearer than the nearest of theirs, or farther.
 */
export const middlesOf = (round: Round): readonly [far: number, near: number] => {
  const spread = spreadOf(round);
  const [xx, xy, yy, xz, yz] = [spread(0, 0), spread(0, 1), spread(1, 1), spread(0, 2), spread(1, 2)];
  const area = xx * yy - xy * xy;
  const half = round.ball !== null || area < FLAT ? 0 : Math.sqrt(Math.max((xz * xz * yy - 2 * xz * yz * xy + yz * yz * xx) / area, 0));
  return [round.centre[2] - half, round.centre[2] + half];
};

/**
 * An ellipsoid is the unit ball under its half axes A, and A times its transpose holds all that is needed: with P its part
 * in the picture and r its part between picture and depth, the near and the far side at d from the centre are
 * r P^-1 d +- sqrt((zz - r P^-1 r)(1 - d P^-1 d)).
 */
export const passageOfRound = ({ centre: [cx, cy, cz], halfAxes }: Round): PassageAt => {
  const sum = (i: 0 | 1 | 2, j: 0 | 1 | 2): number => halfAxes.reduce((total, axis) => total + axis[i] * axis[j], 0);
  const [xx, xy, yy, xz, yz, zz] = [sum(0, 0), sum(0, 1), sum(1, 1), sum(0, 2), sum(1, 2), sum(2, 2)];
  const area = xx * yy - xy * xy;
  if (area < FLAT) return () => null;
  const [leanX, leanY] = [(xz * yy - yz * xy) / area, (yz * xx - xz * xy) / area];
  const depth = Math.max(zz - leanX * xz - leanY * yz, 0);
  return (x, y) => {
    const [dx, dy] = [x - cx, y - cy];
    const left = 1 - (dx * dx * yy - 2 * dx * dy * xy + dy * dy * xx) / area;
    if (left < 0) return null;
    const middle = cz + leanX * dx + leanY * dy;
    const half = Math.sqrt(depth * left);
    return [middle + half, middle - half];
  };
};

/**
 * Two balls and everything between them: the ball at the share t of the way has the centre c(t) and the radius r(t), and the
 * near side is the greatest z(t) + sqrt(R(t)) with R(t) = r(t)^2 - |place - c(t)|^2 = a + 2bt + ct^2.
 */
export const passageOfTaper = (from: Round, to: Round): PassageAt => {
  const [start, end] = [from.ball ?? 0, to.ball ?? 0];
  const [wayX, wayY, rise] = sub3(to.centre, from.centre);
  const c = (end - start) ** 2 - wayX * wayX - wayY * wayY;
  return (x, y) => {
    const [dx, dy] = [x - from.centre[0], y - from.centre[1]];
    const a = start * start - dx * dx - dy * dy;
    const b = start * (end - start) + dx * wayX + dy * wayY;
    const range = rangeOf(a, b, c);
    if (range === null) return null;
    const near = (slope: number): number => highest({ a, b, c }, range, slope);
    return [from.centre[2] + near(rise), from.centre[2] - near(-rise)];
  };
};

/** The shares of the way at which the line of sight runs through the ball, none if it passes all of them by. */
const rangeOf = (a: number, b: number, c: number): Vec2 | null => {
  const root = b * b - a * c;
  if (c >= 0) {
    // One ball hides the other, so one of the two ends is the widest.
    if (a < 0 && a + 2 * b + c < 0) return null;
    if (a >= 0 && a + 2 * b + c >= 0) return [0, 1];
    const edge = c === 0 ? -a / (2 * b) : (-b + Math.sqrt(Math.max(root, 0)) * (a < 0 ? 1 : -1)) / c;
    const cut = Math.min(Math.max(edge, 0), 1);
    return a >= 0 ? [0, cut] : [cut, 1];
  }
  if (root < 0) return null;
  const half = Math.sqrt(root) / -c;
  const [first, last] = [Math.max(-b / c - half, 0), Math.min(-b / c + half, 1)];
  return first > last ? null : [first, last];
};

/** The greatest t * slope + sqrt(a + 2bt + ct^2) in a range. */
const highest = ({ a, b, c }: { readonly a: number; readonly b: number; readonly c: number }, [first, last]: Vec2, slope: number): number => {
  const at = (t: number): number => t * slope + Math.sqrt(Math.max(a + 2 * b * t + c * t * t, 0));
  const ends = Math.max(at(first), at(last));
  if (c >= 0) return ends;
  const top = -b / c + Math.sign(slope) * Math.sqrt((slope * slope * Math.max(a - (b * b) / c, 0)) / (c * (c - slope * slope)));
  return top > first && top < last ? at(top) : ends;
};
