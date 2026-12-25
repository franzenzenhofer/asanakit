import { radToDeg, tidyDeg } from '../core/angles.js';
import { jointQuat } from '../core/joints.js';
import { angleAbout, conjugateQuat, mulQuat, rotateVec3, type Quat } from '../core/quat.js';
import type { BoneDef, JointRotation } from '../core/types.js';
import { cross3, dot3 } from '../core/vec3.js';
import { CHANNELS, ROM } from './rom.js';

/**
 * Closer to the flexion axis than this, in radians, a bone does not say how far its joint is flexed.
 * The angles of a file are rounded (`tidyDeg`), which moves a bone by up to half of this.
 */
const ON_AXIS = 3e-7;

/** What the rounding of a file can leave in an angle that is 0, in degrees. */
const ROUNDING_DEG = 1.5e-5;

type Swing = Pick<JointRotation, 'flex' | 'abduct'>;

const withTwist = (bone: BoneDef, turn: Quat, swing: Swing): JointRotation => {
  const rest = mulQuat(conjugateQuat(jointQuat(bone, swing)), turn);
  return { flex: tidyDeg(swing.flex), abduct: tidyDeg(swing.abduct), twist: tidyDeg(angleAbout(bone.twistAxis, rest)) };
};

/** The ends of the range of one channel. A channel the joint lacks allows nothing but 0. */
const limitsOf = (bone: BoneDef, channel: keyof JointRotation): readonly [min: number, max: number] => {
  const { min, max } = ROM[bone.id][channel] ?? { min: 0, max: 0 };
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

/** A knee has no abduction, so a trace of it is rounding, and lint would call it a movement a knee cannot make. */
const withoutTrace = (bone: BoneDef, abduct: number): number =>
  ROM[bone.id].abduct === undefined && Math.abs(abduct) < ROUNDING_DEG ? 0 : abduct;

/**
 * Every spelling of a turn worth a look. The three axes of a joint are at right angles, so
 * where the turn takes the twist axis gives flexion and abduction, in two ways: abduct, or
 * abduct past 90 and flex half around.
 */
const spellingsOf = (bone: BoneDef, turn: Quat): JointRotation[] => {
  const { flexAxis, abductAxis, twistAxis } = bone;
  const handed = Math.sign(dot3(flexAxis, cross3(abductAxis, twistAxis)));
  const aim = rotateVec3(turn, twistAxis);
  const sideways = handed * dot3(flexAxis, aim);
  const forward = -handed * dot3(abductAxis, aim);
  const along = dot3(twistAxis, aim);
  const rest = Math.hypot(forward, along);
  return ([1, -1] as const).flatMap((way) => {
    const abduct = withoutTrace(bone, radToDeg(Math.atan2(sideways, way * rest)));
    if (rest < ON_AXIS) return sharesOnAxis(bone, turn, abduct, handed * sideways > 0 ? -1 : 1);
    return [withTwist(bone, turn, { flex: radToDeg(Math.atan2(way * forward, way * along)), abduct })];
  });
};

/** Degrees beyond what the joint can do, over all channels. */
const beyondRange = (bone: BoneDef, joint: JointRotation): number =>
  CHANNELS.reduce((sum, channel) => {
    const [min, max] = limitsOf(bone, channel);
    return sum + Math.max(0, min - joint[channel], joint[channel] - max);
  }, 0);

const effort = (joint: JointRotation): number =>
  CHANNELS.reduce((sum, channel) => sum + Math.abs(joint[channel]), 0);

/**
 * The joint angles that turn the bone by `turn` against its parent. Every turn has two
 * spellings (an arm overhead is 180 of flexion, or 180 of abduction and 180 of twist), and
 * a bone straight sideways has endlessly many. This picks the one a real joint can do, or
 * the nearest to that, then the one that moves the least, then the first.
 */
export const nearestJointAngles = (bone: BoneDef, turn: Quat): JointRotation =>
  spellingsOf(bone, turn).reduce((best, next) => {
    const gain = beyondRange(bone, best) - beyondRange(bone, next) || effort(best) - effort(next);
    return gain > 0 ? next : best;
  });
