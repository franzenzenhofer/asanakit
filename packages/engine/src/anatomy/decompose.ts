import { degToRad, normalizeDeg, radToDeg, tidyDeg } from '../core/angles.js';
import { jointQuat } from '../core/joints.js';
import { angleAbout, conjugateQuat, mulQuat, rotateVec3, type Quat } from '../core/quat.js';
import type { BoneDef, JointRotation } from '../core/types.js';
import { cross3, dot3 } from '../core/vec3.js';
import { roundedForFile } from '../format/index.js';
import { CHANNELS, isHinge, rangeAt, ROM } from './rom.js';

/**
 * Closer to the flexion axis than this, in radians, a bone does not say how far its joint is flexed.
 * The angles of a file are rounded (`tidyDeg`), which moves a bone by up to half of this.
 */
const ON_AXIS = 3e-7;

/**
 * As near to the flexion axis as this, in radians, lint does not tell flexion from twist. A thigh held out to the side
 * that is 5 degrees too low turns by 90 where the level one flexes by 15 and turns by 75, and no eye sees
 * the difference. Ten degrees are what `rom-check.ts` leaves for an angle judged by eye.
 */
const NEAR_AXIS = degToRad(10);

/** What the rounding of a file can leave in an angle that is 0, in degrees. */
const ROUNDING_DEG = 1.5e-5;

type Swing = Pick<JointRotation, 'flex' | 'abduct'>;

const withTwist = (bone: BoneDef, turn: Quat, swing: Swing): JointRotation => {
  const rest = mulQuat(conjugateQuat(jointQuat(bone, swing)), turn);
  return { flex: tidyDeg(swing.flex), abduct: tidyDeg(swing.abduct), twist: tidyDeg(angleAbout(bone.twistAxis, rest)) };
};

type Ends = readonly [min: number, max: number];

/** The ends of the range of one channel. A channel the joint lacks allows nothing but 0. */
export const limitsOf = (bone: BoneDef, channel: keyof JointRotation): Ends => {
  const { min, max } = ROM[bone.id][channel] ?? { min: 0, max: 0 };
  return [min, max];
};

/** The same for a joint that is bent by `flex`: a knee turns less when it is nearly straight. */
export const limitsAt = (bone: BoneDef, channel: keyof JointRotation, flex: number): Ends => {
  const { min, max } = rangeAt(bone.id, channel, flex) ?? { min: 0, max: 0 };
  return [min, max];
};

/**
 * With the bone on the flexion axis, flexion and twist are the same movement, and any share of
 * it can be either. The best share has one of the two at rest or at an end of its range, so
 * these are all that need a look. `perFlex` is what a degree of flexion adds to the twist.
 */
const sharesOnAxis = (bone: BoneDef, turn: Quat, abduct: number, perFlex: 1 | -1): JointRotation[] => {
  const { twist: all } = withTwist(bone, turn, { flex: 0, abduct });
  const flexions = [
    0,
    ...[0, ...limitsOf(bone, 'twist')].map((twist) => (twist - all) * perFlex),
    ...limitsOf(bone, 'flex'),
  ];
  return flexions.map((flex) => withTwist(bone, turn, { flex, abduct }));
};

/** A knee has no abduction, so a trace of it is rounding, and a file would show a movement that a knee does not have. */
const withoutTrace = (bone: BoneDef, abduct: number): number =>
  ROM[bone.id].abduct === undefined && Math.abs(abduct) < ROUNDING_DEG ? 0 : abduct;

/** Where a turn takes the twist axis: how far to the side, how far off the flexion axis, and what a degree of flexion adds to the twist there. */
interface Aimed {
  readonly sideways: number;
  readonly forward: number;
  readonly along: number;
  readonly rest: number;
  readonly perFlex: 1 | -1;
}

const aimedBy = ({ flexAxis, abductAxis, twistAxis }: BoneDef, turn: Quat): Aimed => {
  const handed = Math.sign(dot3(flexAxis, cross3(abductAxis, twistAxis)));
  const aim = rotateVec3(turn, twistAxis);
  const [sideways, forward, along] = [handed * dot3(flexAxis, aim), -handed * dot3(abductAxis, aim), dot3(twistAxis, aim)];
  return { sideways, forward, along, rest: Math.hypot(forward, along), perFlex: handed * sideways > 0 ? -1 : 1 };
};

/** The two ways to abduct: out to the side, or past 90 with half a turn of flexion. */
const WAYS = [1, -1] as const;

const abductOf = (bone: BoneDef, { sideways, rest }: Aimed, way: 1 | -1): number =>
  withoutTrace(bone, radToDeg(Math.atan2(sideways, way * rest)));

/**
 * Every spelling of a turn worth a look. The three axes of a joint are at right angles, so
 * where the turn takes the twist axis gives flexion and abduction, in two ways: abduct, or
 * abduct past 90 and flex half around. Nearer to the flexion axis than `onAxis` it can be shared between flexion and twist.
 */
const spellingsOf = (bone: BoneDef, turn: Quat, onAxis: number): JointRotation[] => {
  const aimed = aimedBy(bone, turn);
  return WAYS.flatMap((way) => {
    const abduct = abductOf(bone, aimed, way);
    const exact = withTwist(bone, turn, { flex: radToDeg(Math.atan2(way * aimed.forward, way * aimed.along)), abduct });
    if (aimed.rest >= onAxis) return [exact];
    const shares = sharesOnAxis(bone, turn, abduct, aimed.perFlex);
    return aimed.rest < ON_AXIS ? shares : [exact, ...shares];
  });
};

/**
 * How much twist a bone near its flexion axis has to gain until twist and flexion, which are one movement there, are both at an end of
 * their ranges. Away from that axis nothing is shared, so there is nothing to gain. `slack` widens the ranges at each end.
 */
export const twistsToShare = (bone: BoneDef, turn: Quat, slack: number): readonly number[] => {
  const aimed = aimedBy(bone, turn);
  if (aimed.rest >= NEAR_AXIS) return [];
  const ends = (channel: keyof JointRotation): readonly number[] => limitsOf(bone, channel).map((limit, i) => limit + (i === 0 ? -slack : slack));
  return WAYS.flatMap((way) => {
    const { twist: all } = withTwist(bone, turn, { flex: 0, abduct: abductOf(bone, aimed, way) });
    return ends('twist').flatMap((twist) => ends('flex').map((flex) => twist - aimed.perFlex * flex - all));
  });
};

/** Degrees beyond what the joint can do, for each of `CHANNELS`. */
export const beyondEach = (bone: BoneDef, joint: JointRotation): readonly number[] =>
  CHANNELS.map((channel) => {
    const [min, max] = limitsAt(bone, channel, joint.flex);
    return Math.max(0, min - joint[channel], joint[channel] - max);
  });

/** The same over all channels. */
export const beyondRange = (bone: BoneDef, joint: JointRotation): number =>
  beyondEach(bone, joint).reduce((sum, beyond) => sum + beyond, 0);

const effort = (joint: JointRotation): number =>
  CHANNELS.reduce((sum, channel) => sum + Math.abs(joint[channel]), 0);

const nearestOf = (bone: BoneDef, spellings: readonly JointRotation[]): JointRotation =>
  spellings.reduce((best, next) => {
    const gain = beyondRange(bone, best) - beyondRange(bone, next) || effort(best) - effort(next);
    return gain > 0 ? next : best;
  });

/**
 * The joint angles that turn the bone by `turn` against its parent. Every turn has two
 * spellings (an arm overhead is 180 of flexion, or 180 of abduction and 180 of twist), and
 * a bone straight sideways has endlessly many. This picks the one a real joint can do, or
 * the nearest to that, then the one that moves the least, then the first.
 */
export const nearestJointAngles = (bone: BoneDef, turn: Quat): JointRotation =>
  nearestOf(bone, spellingsOf(bone, turn, ON_AXIS));

/** The angle as a number at most half a turn away from another one: 187 beside 170, and not -173. */
const countedFrom = (from: number, angle: number): number => roundedForFile(from + normalizeDeg(angle - from));

/**
 * The angles of `turn` that are the least movement away from the angles `from`, for telling a change. The joint angles
 * of `nearestJointAngles` jump where another spelling becomes the nearer one: an arm that goes from 170 to 187 overhead
 * would change from 170 of flexion to 7 of flexion, 180 of abduction and 180 of twist.
 */
export const jointAnglesFrom = (bone: BoneDef, turn: Quat, from: JointRotation): JointRotation => {
  const movement = (joint: JointRotation): number => CHANNELS.reduce((sum, channel) => sum + Math.abs(joint[channel] - from[channel]), 0);
  return spellingsOf(bone, turn, ON_AXIS)
    .map(({ flex, abduct, twist }): JointRotation => (
      { flex: countedFrom(from.flex, flex), abduct: countedFrom(from.abduct, abduct), twist: countedFrom(from.twist, twist) }))
    .reduce((best, next) => (movement(next) < movement(best) ? next : best));
};

/**
 * The same angle, counted the way round that ends nearest to the range: an arm 8 past overhead is at 188, not at -172.
 * A knee and an elbow count from straight: no shin gets to the front of the leg by folding on through the thigh.
 */
const countedFromRange = (bone: BoneDef, joint: JointRotation): JointRotation => {
  const nearest = (channel: keyof JointRotation): number => {
    const [min, max] = limitsAt(bone, channel, joint.flex);
    const angle = joint[channel];
    if (channel === 'flex' && isHinge(bone.id)) return angle;
    if (angle > max && min - (angle - 360) < angle - max) return angle - 360;
    return angle < min && angle + 360 - max < min - angle ? angle + 360 : angle;
  };
  return { flex: nearest('flex'), abduct: nearest('abduct'), twist: nearest('twist') };
};

/**
 * The joint angles lint compares with the range. A file needs the exact ones between -180 and 180, which are those of
 * `nearestJointAngles`. A finding needs those that say how far the joint is from what a body can do.
 */
export const measuredJointAngles = (bone: BoneDef, turn: Quat): JointRotation =>
  nearestOf(bone, spellingsOf(bone, turn, NEAR_AXIS).map((joint) => countedFromRange(bone, joint)));
