/**
 * The rolls of a bone at which one of its joints comes to the end of a range.
 *
 * When a bone rolls, every part of the matrix of its joint is `a + b cos + c sin` of the roll. Each end of a range is such a sum that is 0,
 * so it is met at two rolls at most, and they are worked out and not searched. Between two of them a joint stays in or out of its range.
 */
import { degToRad, normalizeDeg, radToDeg } from '../core/angles.js';
import { jointQuat } from '../core/joints.js';
import { conjugateQuat, rotateVec3, type Quat } from '../core/quat.js';
import type { BoneDef, JointRotation } from '../core/types.js';
import { cross3, dot3, type Vec3 } from '../core/vec3.js';
import { limitsOf } from './decompose.js';
import { ANGLE_EPSILON } from './rom-check.js';
import { type Channel, CHANNELS } from './rom.js';

/** A sum that swings by less than this does not depend on the roll. */
const NO_SWING = 1e-12;

/** Where `a + b cos + c sin` is 0, from its values at 0, 120 and 240 degrees. */
const zerosOf = ([at0, at120, at240]: readonly [number, number, number]): readonly number[] => {
  const middle = (at0 + at120 + at240) / 3;
  const [cos, sin] = [at0 - middle, (at120 - at240) / Math.sqrt(3)];
  const swing = Math.hypot(cos, sin);
  if (swing < NO_SWING || Math.abs(middle) > swing) return [];
  const [top, aside] = [radToDeg(Math.atan2(sin, cos)), radToDeg(Math.acos(-middle / swing))];
  return [top - aside, top + aside];
};

const THIRDS = [0, 120, 240] as const;

/** What is 0 when the angle of a channel is `limit`, or half a turn from there. For abduction it is only 0 at the limit. */
const missOf = (bone: BoneDef, channel: Channel, limit: number): ((turn: Quat) => number) => {
  const { flexAxis, abductAxis, twistAxis } = bone;
  const handed = Math.sign(dot3(flexAxis, cross3(abductAxis, twistAxis)));
  const [cos, sin] = [Math.cos(degToRad(limit)), Math.sin(degToRad(limit))];
  if (channel === 'abduct') return (turn) => handed * dot3(flexAxis, rotateVec3(turn, twistAxis)) - sin;
  if (channel === 'flex') {
    return (turn) => {
      const aim = rotateVec3(turn, twistAxis);
      return -handed * dot3(abductAxis, aim) * cos - dot3(twistAxis, aim) * sin;
    };
  }
  return (turn) => {
    const axis = rotateVec3(conjugateQuat(turn), flexAxis);
    return dot3(flexAxis, axis) * sin + handed * dot3(abductAxis, axis) * cos;
  };
};

/** So a joint exactly at an end of its range is inside it for sure, and rounding does not part it from there. Lint lets twice as much pass. */
const ROUNDING = ANGLE_EPSILON / 2;

/** Both ends of a range, `slack` degrees further out. */
const endsOf = (bone: BoneDef, channel: Channel, slack: number): readonly [number, number] => {
  const [min, max] = limitsOf(bone, channel);
  return [min - slack - ROUNDING, max + slack + ROUNDING];
};

/** The rolls at which one of these channels is at an end of its range. `turnAt` says how the joint is turned at a roll of either of its bones. */
export const rollsAtLimits = (bone: BoneDef, turnAt: (roll: number) => Quat, slack: number): readonly number[] => {
  const [a, b, c] = [turnAt(THIRDS[0]), turnAt(THIRDS[1]), turnAt(THIRDS[2])];
  return CHANNELS.flatMap((channel) => endsOf(bone, channel, slack).flatMap((limit) => {
    const miss = missOf(bone, channel, limit);
    return zerosOf([miss(a), miss(b), miss(c)]);
  }));
};

/** How far a bone at `from` has to be rolled about `axis` to be at `to`. */
const rollBetween = (axis: Vec3, from: Vec3, to: Vec3): number =>
  radToDeg(Math.atan2(dot3(axis, cross3(from, to)), dot3(from, to) - dot3(axis, from) * dot3(axis, to)));

/** Two angles of a joint held at a value each, while the third one goes its way. */
type Held = Omit<JointRotation, Channel> & { readonly open: Channel; readonly at: JointRotation };

/**
 * Every two angles at an end of their ranges. A foot rolls about its sole, 20 degrees off its own length, so its roll also moves where it
 * points. That goes furthest at an end of the roll or in the middle, where it turns back, so a roll of 0 counts as an end.
 */
const heldPairs = (bone: BoneDef, slack: number): readonly Held[] => {
  const [flexes, abducts] = [endsOf(bone, 'flex', slack), endsOf(bone, 'abduct', slack)];
  const twists = [...endsOf(bone, 'twist', slack), 0];
  return [
    ...flexes.flatMap((flex) => twists.map((twist): Held => ({ open: 'abduct', at: { flex, abduct: 0, twist } }))),
    ...flexes.flatMap((flex) => abducts.map((abduct): Held => ({ open: 'twist', at: { flex, abduct, twist: 0 } }))),
    ...abducts.flatMap((abduct) => twists.map((twist): Held => ({ open: 'flex', at: { flex: 0, abduct, twist } }))),
  ];
};

/**
 * The same for a joint whose outer bone rolls as it likes: the rolls of the bone above it at which the way the outer one points, `direction`
 * seen from the bone above, comes in reach or goes out of it. `along` is the length of the bone above.
 */
export const rollsAtReach = (bone: BoneDef, { along, direction }: { readonly along: Vec3; readonly direction: Vec3 }, slack: number): readonly number[] =>
  heldPairs(bone, slack).flatMap(({ open, at }) => {
    const pointsTo = (angle: number): Vec3 => rotateVec3(jointQuat(bone, { ...at, [open]: angle }), bone.dir);
    const miss = (angle: number): number => dot3(pointsTo(angle), along) - dot3(direction, along);
    const [min, max] = endsOf(bone, open, slack);
    return zerosOf([miss(THIRDS[0]), miss(THIRDS[1]), miss(THIRDS[2])]).map(normalizeDeg)
      .filter((angle) => angle >= min && angle <= max)
      .map((angle) => rollBetween(along, pointsTo(angle), direction));
  });
