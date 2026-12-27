/**
 * Two bones and the hinge between them, such as an arm: where they go when the far end is pulled to a point.
 *
 * The hinge is fixed in the upper bone. So the far end can come nearer only by bending about it, and everything else is one
 * turn of the whole limb about its start. Of all such turns the shortest is taken: it leaves the elbow nearest to where it is.
 *
 * Everything is seen from the start of the limb, the shoulder or the hip joint. No joint range is known here but that of the bend.
 */
import { radToDeg } from '../core/angles.js';
import { axisAngleDeg, mulQuat, QUAT_IDENTITY, rotateVec3, rotationTo, slerpQuat, type Quat } from '../core/quat.js';
import { add3, cross3, dot3, len3, normalize3, scale3, sub3, type Vec3 } from '../core/vec3.js';

/**
 * The sign of a turn about a line along the limb, seen from its start, that takes the knee of a standing leg outward. It differs between
 * left and right.
 */
export type Outward = 1 | -1;

export interface TwoBones {
  /** From the start of the limb to its hinge. */
  readonly toMiddle: Vec3;
  /** From the hinge to the point that is pulled. It need not lie on the lower bone: a hand bent at the wrist does not. */
  readonly toEnd: Vec3;
  /** The unit axis of the hinge, at right angles to the upper bone. A positive turn about it bends the limb. */
  readonly hinge: Vec3;
  /** How far the limb is bent, and between which angles it may be, in degrees. */
  readonly bend: { readonly now: number; readonly min: number; readonly max: number };
  readonly outward: Outward;
}

/** How the two bones are turned against the way they were. */
export interface LimbTurn {
  readonly upper: Quat;
  readonly lower: Quat;
}

/**
 * The most the limb turns toward a target that is nearer to its start than it can fold. There a tiny pull points anywhere,
 * so the end goes round step by step.
 */
const CLOSE_TURN_DEG = 10;

const NO_LENGTH = 1e-9;

/** The angle between two directions of any length, in degrees. */
export const angleBetween = (a: Vec3, b: Vec3): number => radToDeg(Math.atan2(len3(cross3(a, b)), dot3(a, b)));

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/**
 * The end as the hinge sees it: only the part of `toEnd` at right angles to the hinge goes round. `at` is the angle from the
 * upper bone to that part, in degrees. It is the bend itself if the end lies on the lower bone.
 */
interface Swing {
  readonly radius: number;
  readonly at: number;
  readonly min: number;
  readonly max: number;
}

const swingOf = ({ toMiddle, toEnd, hinge, bend }: TwoBones): Swing => {
  const round = sub3(toEnd, scale3(hinge, dot3(toEnd, hinge)));
  const at = radToDeg(Math.atan2(dot3(hinge, cross3(toMiddle, round)), dot3(toMiddle, round)));
  return { radius: len3(round), at, min: at + bend.min - bend.now, max: at + bend.max - bend.now };
};

/** The change of the bend that brings the end to where the upper bone and the part that goes round have this cosine. */
const bendTo = (bones: TwoBones, cosine: number, limit: number): number => {
  const { at, min, max } = swingOf(bones);
  const swing = radToDeg(Math.acos(clamp(cosine, -1, 1)));
  // Where a hand is bent back at the wrist, an elbow that is hardly bent brings the fingertips just as far as one that is bent a little more.
  const straighter = -swing >= min && Math.abs(-swing - at) < Math.abs(swing - at) ? -swing : swing;
  return clamp(clamp(straighter, min, max) - at, -limit, limit);
};

const bendForDistance = (bones: TwoBones, distance: number, limit: number): number => {
  const [upper, lower] = [len3(bones.toMiddle), len3(bones.toEnd)];
  return bendTo(bones, (distance ** 2 - upper ** 2 - lower ** 2) / (2 * upper * swingOf(bones).radius), limit);
};

const distanceBentBy = ({ toMiddle, toEnd, hinge }: TwoBones, bend: number): number =>
  len3(add3(toMiddle, rotateVec3(axisAngleDeg(hinge, bend), toEnd)));

/** The nearest the end can come to the start, with the limb folded as far as it goes. */
export const closestReach = (bones: TwoBones): number => distanceBentBy(bones, bones.bend.max - bones.bend.now);

/** The farthest the end can get from the start: the limb is straight, or as straight as it gets. */
export const farthestReach = (bones: TwoBones): number => {
  const { at, min, max } = swingOf(bones);
  return distanceBentBy(bones, clamp(0, min, max) - at);
};

/**
 * The farthest the end gets without a needless bend. With a hand bent back at the wrist the fingertips are farthest away when the elbow is a
 * little bent, by a hair's breadth. An elbow that is straighter than that stays as it is.
 */
export const easyReach = (bones: TwoBones): number => (swingOf(bones).at < 0 ? distanceBentBy(bones, 0) : farthestReach(bones));

const HALF_TURN = 180;

/** Degrees that come from calculating. */
const DUST = 1e-6;

/**
 * The angle about a unit axis from where one direction points, seen along the axis, to where another does. To the opposite side both
 * ways are equally long; then it goes outward.
 */
export const angleAround = (axis: Vec3, from: Vec3, to: Vec3, outward: Outward): number => {
  const across = (v: Vec3): Vec3 => sub3(v, scale3(axis, dot3(v, axis)));
  const [a, b] = [across(from), across(to)];
  if (len3(a) < NO_LENGTH || len3(b) < NO_LENGTH) return 0;
  const angle = radToDeg(Math.atan2(dot3(axis, cross3(a, b)), dot3(a, b)));
  return HALF_TURN - Math.abs(angle) < DUST ? outward * HALF_TURN : angle;
};

/** The shortest turn from one direction to another, but at most this many degrees of it. */
const turnToward = (from: Vec3, to: Vec3, limit: number): Quat => {
  if (len3(to) < NO_LENGTH) return QUAT_IDENTITY;
  const turn = rotationTo(from, to);
  const degrees = 2 * radToDeg(Math.acos(clamp(turn[3], -1, 1)));
  return degrees <= limit ? turn : slerpQuat(QUAT_IDENTITY, turn, limit / degrees);
};

/** The same for a target that may be nearer to the start than `near`: there the end goes round step by step. */
export const turnTowardStart = (from: Vec3, to: Vec3, near: number, limit: number): Quat =>
  turnToward(from, to, len3(to) < near ? Math.min(limit, CLOSE_TURN_DEG) : limit);

/** How much of a pull is done. */
export interface Stride {
  /** The most the bend changes and the most the limb turns, in degrees. */
  readonly limit: number;
  /** The share of what is left of the way with that limit, from 0 to 1. */
  readonly share: number;
}

/** The turn of both bones that brings the end to `target`, or as near to it as the limb gets: straight toward it. */
export const reachFor = (bones: TwoBones, target: Vec3, { limit, share }: Stride): LimbTurn => {
  const distance = len3(target);
  const end = add3(bones.toMiddle, bones.toEnd);
  const way = rotateVec3(slerpQuat(QUAT_IDENTITY, turnTowardStart(end, target, closestReach(bones), limit), share), end);
  const bent = axisAngleDeg(bones.hinge, share * bendForDistance(bones, distance, limit));
  const upper = rotationTo(add3(bones.toMiddle, rotateVec3(bent, bones.toEnd)), way);
  return { upper, lower: mulQuat(upper, bent) };
};

/** The same with the hinge held in its place, as an elbow on the floor is: the upper bone only rolls about its length. */
export const reachFromHinge = (bones: TwoBones, target: Vec3, { limit, share }: Stride): LimbTurn => {
  const fromHinge = sub3(target, bones.toMiddle);
  if (len3(fromHinge) < NO_LENGTH) return { upper: QUAT_IDENTITY, lower: QUAT_IDENTITY };
  const [along, way] = [normalize3(bones.toMiddle), normalize3(fromHinge)];
  const cosine = (dot3(along, way) * len3(bones.toEnd)) / swingOf(bones).radius;
  const bent = axisAngleDeg(bones.hinge, share * bendTo(bones, cosine, limit));
  const roll = angleAround(along, rotateVec3(bent, bones.toEnd), way, bones.outward);
  const upper = axisAngleDeg(along, share * clamp(roll, -limit, limit));
  return { upper, lower: mulQuat(upper, bent) };
};
