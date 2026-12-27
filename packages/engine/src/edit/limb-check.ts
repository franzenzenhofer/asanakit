/**
 * How far a limb is from what a body can do, cheap enough to ask many times in one step of a drag.
 *
 * It is the question of `aimed-check.ts`, asked of one limb whose upper bone is rolled already. The forearm or shin, when nobody
 * wrote its roll, is turned so that the hand or foot bends the way its joint bends most; `sound-rolls.ts` works out all rolls
 * instead, both ways round. So what is sound here is meant to be sound for lint, and lint may find a way where this finds none. A limb
 * with no degree beyond a range here and a finding there is a fault of that search.
 */
import { beyondEach, measuredJointAngles } from '../anatomy/decompose.js';
import { PER_MISSING } from '../anatomy/limb-fit.js';
import { CHANNELS, rangeAt, ROM, type Channel } from '../anatomy/rom.js';
import { aimedTwistAxis } from '../core/aim.js';
import { normalizeDeg, radToDeg } from '../core/angles.js';
import { angleAbout, axisAngleDeg, conjugateQuat, mulQuat, rotateVec3, rotationTo, type Quat } from '../core/quat.js';
import { cross3, dot3 } from '../core/vec3.js';
import { NOISE } from './farthest.js';
import type { Limb, LimbBone } from './limb.js';

const against = (parent: Quat, orientation: Quat): Quat => mulQuat(conjugateQuat(parent), orientation);

/** Degrees beyond the range of each joint of a limb, for flexion, abduction and twist one after the other. */
export type Excess = readonly number[];

const excessAt = ({ def }: LimbBone, parent: Quat, orientation: Quat): Excess =>
  beyondEach(def, measuredJointAngles(def, against(parent, orientation)));

export const total = (excess: Excess): number => excess.reduce((sum, degrees) => sum + degrees, 0);

export const isSound = (excess: Excess): boolean => total(excess) === 0;

/** Whether no joint is further beyond its range than before. `slack` is what a joint within its range may lose by rounding. */
export const isNoWorse = (excess: Excess, before: Excess, slack: number): boolean =>
  excess.every((degrees, i) => degrees <= Math.max(slack, (before[i] ?? 0) + NOISE));

/** Whether a limb with this excess need not be searched any further. */
export type IsEnough = (excess: Excess) => boolean;

/** The first that is good enough, or the least of all. */
const leastOf = <T>(ways: readonly T[], excess: (way: T) => Excess, isEnough: IsEnough): Excess => {
  let best: Excess | null = null;
  for (const way of ways) {
    const next = excess(way);
    if (isEnough(next)) return next;
    if (best === null || total(next) < total(best)) best = next;
  }
  if (best === null) throw new Error('There is no way to lie, so nothing to measure');
  return best;
};

/** The shoulder or hip alone. */
export const rootExcess = ({ base, bones: [upper] }: Limb): Excess => excessAt(upper, base, upper.orientation);

/** Rolls of a free hand or foot, in degrees of twist, tried one after the other: bending alone, then with a turn. */
const HAND_ROLLS = [0, 20, -20];

/** The hand on a forearm that is rolled this way. A hand of free roll goes with the forearm and bends, and turns if it must. */
const handExcess = (hand: LimbBone, forearm: Quat, isEnough: IsEnough): Excess => {
  if (!hand.free) return excessAt(hand, forearm, hand.orientation);
  const [rest, direction] = [rotateVec3(forearm, hand.def.dir), rotateVec3(hand.orientation, hand.def.dir)];
  const bent = mulQuat(rotationTo(rest, direction), forearm);
  return leastOf(HAND_ROLLS, (roll) => excessAt(hand, forearm, mulQuat(bent, axisAngleDeg(aimedTwistAxis(hand.def), roll))), isEnough);
};

/**
 * The twists of a forearm of free roll with which the hand bends about its flexion axis alone, one for each way of bending.
 * For one that the forearm does not reach, both ends of its range.
 */
const twistsFor = ({ bones: [upper, { def }, hand] }: Limb, forearm: Quat): readonly number[] => {
  const flex = angleAbout(def.flexAxis, against(upper.orientation, forearm));
  const { min, max } = rangeAt(def.id, 'twist', flex) ?? { min: 0, max: 0 };
  const toHand = rotateVec3(against(forearm, hand.orientation), hand.def.dir);
  const front = cross3(def.twistAxis, def.flexAxis);
  const exact = radToDeg(Math.atan2(dot3(toHand, cross3(def.twistAxis, front)), dot3(toHand, front)));
  const inRange = [exact, exact + 180].map(normalizeDeg).filter((twist) => twist >= min && twist <= max);
  return inRange.length === 2 ? inRange : [...inRange, min, max];
};

/**
 * A knee or elbow. It does not give sideways, so where the upper bone can be rolled, lint rolls it rather than let that be:
 * `PER_MISSING` times rather. Counted the same way here, or lint would find the fault in another joint than this.
 */
const hingeExcess = (lower: LimbBone, upper: LimbBone, orientation: Quat): Excess =>
  excessAt(lower, upper.orientation, orientation).map((degrees, i) =>
    upper.free && ROM[lower.def.id][CHANNELS[i] as Channel] === undefined ? degrees * PER_MISSING : degrees);

/** A forearm of free roll that hangs straight on the elbow, not turned against the upper arm. */
const untwisted = ({ bones: [upper, lower] }: Limb): Quat => {
  const [rest, direction] = [rotateVec3(upper.orientation, lower.def.dir), rotateVec3(lower.orientation, lower.def.dir)];
  return mulQuat(rotationTo(rest, direction), upper.orientation);
};

/** Shoulder and elbow, or hip and knee. */
export const upperExcess = (limb: Limb): Excess => {
  const [upper, lower] = limb.bones;
  return [...rootExcess(limb), ...hingeExcess(lower, upper, lower.free ? untwisted(limb) : lower.orientation)];
};

/** The wrist or ankle, for the best way to roll what is free. */
export const endExcess = (limb: Limb, isEnough: IsEnough = isSound): Excess => {
  const [, lower, hand] = limb.bones;
  if (!lower.free) return handExcess(hand, lower.orientation, isEnough);
  const forearm = untwisted(limb);
  return leastOf(twistsFor(limb, forearm), (twist) =>
    handExcess(hand, mulQuat(forearm, axisAngleDeg(lower.def.twistAxis, twist)), isEnough), isEnough);
};

/** All three joints of the limb. */
export const limbExcess = (limb: Limb): Excess => [...upperExcess(limb), ...endExcess(limb)];

/** `isNoWorse` for all three joints. The wrist takes longest to measure, so it is asked last and only as far as needed. */
export const isLimbNoWorse = (limb: Limb, before: Excess, slack: number): boolean => {
  const upper = upperExcess(limb);
  if (!isNoWorse(upper, before, slack)) return false;
  const isEnough = (end: Excess): boolean => isNoWorse(end, before.slice(upper.length), slack);
  return isEnough(endExcess(limb, isEnough));
};
