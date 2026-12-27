/**
 * Pulling one arm or leg. The other bones of the body stay where they are.
 *
 * A way that a joint or the floor does not allow is gone as far as they allow, and from there on along what blocks it.
 * Before a pull stops, the elbow may give way sideways: it is the one freedom a limb has with its hand in one place.
 */
import { axisAngleDeg, QUAT_IDENTITY, slerpQuat, type Quat } from '../core/quat.js';
import { add3, len3, normalize3, sub3, type Vec3 } from '../core/vec3.js';
import { farthest, isNearer, LEAST_WAY, NOISE, towardTarget, type Reached } from './farthest.js';
import { isLimbNoWorse, isNoWorse, limbExcess, rootExcess } from './limb-check.js';
import {
  alike, isWithinTurn, lowestOf, MOST_SWIVEL, outwardOf, pulledPoint, ROUNDING_TURN, spansOf, SWIVELS, swivelled, turned, twoBonesOf, type Limb,
  type PulledJoint,
} from './limb.js';
import { isOnFloor, type Floor } from './posture.js';
import { angleAround, reachFor, reachFromHinge, turnTowardStart, type LimbTurn, type Stride } from './two-bone-ik.js';
import { inWholeDegrees, type WrittenLimb } from './whole-degrees.js';

export interface LimbPull {
  readonly joint: PulledJoint;
  readonly target: Vec3;
  /** The joint of the same limb that must not move, if there is one. */
  readonly held: 'middle' | 'wrist' | null;
  readonly floor: Floor;
  readonly stature: number;
  /** The most any bone turns, in degrees. */
  readonly maxTurn: number;
}

/** The elbow swings around the line from the shoulder to the held hand, to where it is nearest to the target. */
const elbowAroundHeldHand = (limb: Limb, target: Vec3, { limit, share }: Stride): LimbTurn => {
  const [upper, lower] = spansOf(limb);
  const axis = normalize3(add3(upper, lower));
  const angle = Math.min(limit, Math.max(-limit, angleAround(axis, upper, target, outwardOf(limb))));
  return alike(axisAngleDeg(axis, share * angle));
};

/** The limb after a part of the pull, before anybody asked whether a body can do that. */
const pulledBy = (limb: Limb, { joint, target, held }: LimbPull, stride: Stride): Limb => {
  const to = sub3(target, limb.start);
  if (joint === 'middle') {
    if (held === 'wrist') return turned(limb, elbowAroundHeldHand(limb, to, stride), 'held');
    const [upper] = spansOf(limb);
    return turned(limb, alike(slerpQuat(QUAT_IDENTITY, turnTowardStart(upper, to, len3(upper) / 2, stride.limit), stride.share)));
  }
  const bones = twoBonesOf(limb, joint);
  return turned(limb, held === 'middle' ? reachFromHinge(bones, to, stride) : reachFor(bones, to, stride));
};

/** The limb pulled to the target, or as far toward it as a body and the floor allow. `first` is the limb before the whole pull. */
const advanced = (limb: Limb, first: Limb, pull: LimbPull): Reached<Limb> => {
  // A carried hand keeps its angles at wrist and forearm, so only the shoulder has a say.
  const before = pull.held === 'wrist' ? limbExcess(limb) : rootExcess(limb);
  const isBody = (candidate: Limb): boolean =>
    pull.held === 'wrist' ? isLimbNoWorse(candidate, before, NOISE) : isNoWorse(rootExcess(candidate), before, NOISE);
  const swivels = pull.held === null ? SWIVELS : [0];
  const isFree = (candidate: Limb): boolean =>
    isOnFloor(lowestOf(candidate), pull.floor) &&
    isWithinTurn(candidate, first, pull.maxTurn - ROUNDING_TURN) &&
    isBody(candidate);
  return farthest(limb, (share) => {
    const next = pulledBy(limb, pull, { limit: pull.maxTurn, share });
    for (const part of swivels) {
      const candidate = swivelled(next, pull.joint, part * share * Math.min(MOST_SWIVEL, pull.maxTurn));
      if (isFree(candidate)) return candidate;
    }
    return null;
  });
};

/** The limb after the pull, as a file can hold it, or null if it stays as it is: nothing gets the pulled joint nearer. */
export const pullLimb = (limb: Limb, pull: LimbPull, toRoot: Quat, hand: 'aimed' | 'along'): WrittenLimb | null => {
  const ideal = towardTarget(limb, pull.target, {
    pointOf: (at) => pulledPoint(at, pull.joint),
    advance: (at, target) => advanced(at, limb, { ...pull, target }),
  });
  const isNearerNow = (at: Limb, by: number): boolean =>
    isNearer(pulledPoint(at, pull.joint), pulledPoint(limb, pull.joint), pull.target, by);
  if (!isNearerNow(ideal, LEAST_WAY * pull.stature)) return null;
  const next = inWholeDegrees(ideal, {
    before: limb, toRoot, hand: pull.held === 'wrist' ? 'held' : hand,
    allows: (candidate) =>
      isOnFloor(lowestOf(candidate), pull.floor, pull.stature) && isWithinTurn(candidate, limb, pull.maxTurn),
  });
  return next !== null && isNearerNow(next.limb, NOISE) ? next : null;
};
