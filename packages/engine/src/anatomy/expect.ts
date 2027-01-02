import { degToRad, radToDeg } from '../core/angles.js';
import { heightOverFloor } from '../core/floor.js';
import type { LandmarkId, Skeleton } from '../core/types.js';
import { cross3, dot3, len3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import { relationOf, type Expectation } from '../format/expect.js';
import { roundedForFile } from '../format/numbers.js';
import { RELATION_LIMITS, WAYS, type HingeLandmark, type RelationId, type Way } from '../format/relations.js';
import { issueOf } from './issue-message.js';
import type { Issue } from './issue.js';

/** The front of the trunk faces up or down when it is nearer to that than to level. */
const MOST_LEAN = 45;

/** The ends of the two bones that meet in a knee or an elbow. */
const LIMBS: Readonly<Record<HingeLandmark, readonly [LandmarkId, LandmarkId]>> = {
  kneeL: ['hipJointL', 'ankleL'],
  kneeR: ['hipJointR', 'ankleR'],
  elbowL: ['shoulderL', 'wristL'],
  elbowR: ['shoulderR', 'wristR'],
};

/** From 0 to 180 degrees. The arc tangent stays exact for a straight limb, where an arc cosine loses half its digits. */
const angleBetween = (a: Vec3, b: Vec3): number => radToDeg(Math.atan2(len3(cross3(a, b)), dot3(a, b)));

const between = ({ landmarks }: Skeleton, [from, to]: readonly [LandmarkId, LandmarkId]): Vec3 => sub3(landmarks[to], landmarks[from]);

/** 0 is a straight limb, 90 a right angle: the same degrees as `shinL: 90` in `joints`. */
export const bendOf = (skeleton: Skeleton, joint: HingeLandmark): number => {
  const [start, end] = LIMBS[joint];
  return angleBetween(between(skeleton, [start, joint]), between(skeleton, [joint, end]));
};

/** In statures. Two points this near to each other are one, and which way the one is from the other is only rounding. */
const ONE_POINT = 1e-6;

/** The unit vector from the hips to the chest, or null where the trunk is folded so that they are one point. */
const trunkOf = (skeleton: Skeleton): Vec3 | null => {
  const trunk = between(skeleton, ['hipCenter', 'chest']);
  const length = len3(trunk);
  return length <= ONE_POINT * skeleton.scale ? null : scale3(trunk, 1 / length);
};

/** From the right one of a pair of joints to the left one, seen along the trunk, or null where they are one point then. */
const lineAcross = (skeleton: Skeleton, pair: readonly [LandmarkId, LandmarkId]): Vec3 | null => {
  const trunk = trunkOf(skeleton);
  if (trunk === null) return null;
  const line = between(skeleton, pair);
  const across = sub3(line, scale3(trunk, dot3(line, trunk)));
  return len3(across) <= ONE_POINT * skeleton.scale ? null : across;
};

const shouldersOf = (skeleton: Skeleton): Vec3 | null => lineAcross(skeleton, ['shoulderR', 'shoulderL']);

/** Seen along the trunk, from the line of the hips to the line of the shoulders. Positive is a turn to the figure's left. */
const turnOf = (skeleton: Skeleton): number | null => {
  const [trunk, hips, shoulders] = [trunkOf(skeleton), lineAcross(skeleton, ['hipJointR', 'hipJointL']), shouldersOf(skeleton)];
  if (trunk === null || hips === null || shoulders === null) return null;
  return radToDeg(Math.atan2(dot3(trunk, cross3(hips, shoulders)), dot3(hips, shoulders)));
};

/** Out of the breastbone: at right angles to the shoulders and to the trunk. A twist of the hips does not turn it. */
const frontOf = (skeleton: Skeleton): Vec3 | null => {
  const [trunk, shoulders] = [trunkOf(skeleton), shouldersOf(skeleton)];
  return trunk === null || shoulders === null ? null : cross3(shoulders, trunk);
};

const distanceOf = (skeleton: Skeleton, pair: readonly [LandmarkId, LandmarkId]): number => len3(between(skeleton, pair));

/** In degrees toward the figure's left, like `yaw`. */
const WAY_TURN: Readonly<Record<Way, number>> = { forward: 0, leftward: 90, backward: 180, rightward: -90 };

const isWay = (relation: RelationId): relation is Way => (WAYS as readonly RelationId[]).includes(relation);

/** Seen from above, how far the way from one landmark to another is off one of the four ways. Null where the one is straight over the other. */
const offWay = (skeleton: Skeleton, pair: readonly [LandmarkId, LandmarkId], turn: number): number | null => {
  const [x, , z] = between(skeleton, pair);
  if (Math.hypot(x, z) <= ONE_POINT * skeleton.scale) return null;
  return angleBetween([x, 0, z], [Math.sin(degToRad(turn)), 0, Math.cos(degToRad(turn))]);
};

type Measures = { readonly [Id in Exclude<RelationId, Way>]: (skeleton: Skeleton, value: NonNullable<Expectation[Id]>) => number | null };

/** What each relation measures on the solved figure: a length in the room, or degrees. Null where the figure has nothing to measure. */
const MEASURES: Measures = {
  touch: distanceOf,
  apart: distanceOf,
  onFloor: (skeleton, landmark) => Math.abs(heightOverFloor(skeleton, landmark)),
  offFloor: heightOverFloor,
  level: (skeleton, pair) => Math.abs(between(skeleton, pair)[1]),
  stacked: (skeleton, pair) => {
    const [x, , z] = between(skeleton, pair);
    return Math.hypot(x, z);
  },
  straight: bendOf,
  bent: bendOf,
  twist: turnOf,
  faces: (skeleton, way) => {
    const front = frontOf(skeleton);
    return front === null ? null : angleBetween(front, [0, way === 'up' ? 1 : -1, 0]);
  },
};

/** A figure that solved, and where it faces: the `yaw` of its root, in degrees. */
export interface Facing {
  readonly skeleton: Skeleton;
  readonly yaw: number;
}

const measureWay = ({ skeleton, yaw }: Facing, claim: Expectation, way: Way): number | null =>
  offWay(skeleton, claim[way] as [LandmarkId, LandmarkId], yaw + WAY_TURN[way]);

const measure = (figure: Facing, claim: Expectation, relation: RelationId): number | null => {
  // The table is typed by relation, so the function and the value always fit; the compiler cannot follow that through an index.
  const measureOne = (): number | null => {
    if (isWay(relation)) return measureWay(figure, claim, relation);
    return (MEASURES[relation] as (skeleton: Skeleton, value: unknown) => number | null)(figure.skeleton, claim[relation]);
  };
  const measured = measureOne();
  return measured === null ? null : roundedForFile(measured);
};

const limitOf = (claim: Expectation, relation: RelationId, scale: number): number => {
  if (relation === 'twist') return claim.twist as number;
  const own = RELATION_LIMITS[relation];
  if (own === undefined) return MOST_LEAN;
  const limit = claim[own.key] ?? own.usual;
  if (limit === undefined) throw new Error(`"${relation}" needs "${own.key}"`);
  return roundedForFile(own.unit === 'stature' ? limit * scale : limit);
};

/** What cannot be measured is not shown to be true, so no claim about it holds. */
const holds = (relation: RelationId, measured: number | null, limit: number): boolean => {
  if (measured === null) return false;
  if (relation === 'twist') return limit > 0 ? measured >= limit : measured <= limit;
  return RELATION_LIMITS[relation]?.key === 'atLeast' ? measured >= limit : measured <= limit;
};

/** A `stacked` upside down. How far apart the two are seen from above only counts when the first one is higher. */
const orderIssues = (skeleton: Skeleton, claim: Expectation, index: number): Issue[] => {
  if (claim.stacked === undefined) return [];
  const [upper, lower] = claim.stacked;
  const drop = roundedForFile(between(skeleton, claim.stacked)[1]);
  return drop < 0 ? [] : [issueOf({ code: 'expect-order', severity: 'error', index, claim, upper, lower, drop })];
};

const limitIssues = (figure: Facing, claim: Expectation, index: number): Issue[] => {
  const relation = relationOf(claim);
  const measured = measure(figure, claim, relation);
  const limit = limitOf(claim, relation, figure.skeleton.scale);
  return holds(relation, measured, limit) ? [] : [issueOf({ code: 'expect-false', severity: 'error', index, claim, relation, measured, limit })];
};

/**
 * What a pose says must be true of it, against its solved figure. A body can be possible and still be another asana:
 * a Lotus whose feet are not on the thighs breaks no joint. Measured values and limits are compared as a file would hold
 * them, with six decimals, so that a limb of exactly the needed length is not too short by the last bit of a number.
 */
export const expectIssues = (figure: Facing, claims: readonly Expectation[]): Issue[] =>
  claims.flatMap((claim, index) => {
    const upsideDown = orderIssues(figure.skeleton, claim, index);
    return upsideDown.length > 0 ? upsideDown : limitIssues(figure, claim, index);
  });
