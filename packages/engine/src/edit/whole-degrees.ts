/**
 * A pulled limb as a file holds it: every bone by its direction, in whole degrees.
 *
 * Half a degree at the shoulder moves a hand by a quarter of a percent of the height, and rounding each bone by itself adds
 * that up. So the bones are rounded together: of the whole degrees around each direction those are taken that bring the end
 * of the limb nearest to where it was pulled, and of those only ones that push no joint beyond its range.
 */
import { aimedTwistAxis, aimRotation, directionOf } from '../core/aim.js';
import { degToRad, normalizeDeg, radToDeg, tidyDeg } from '../core/angles.js';
import { angleAbout, conjugateQuat, mulQuat, rotateVec3, type Quat } from '../core/quat.js';
import type { AimDirection, BoneDef } from '../core/types.js';
import { add3, dot3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import { POLE_ELEVATION, type PoseSpecInput } from '../format/index.js';
import { aimBone } from './bone.js';
import { NOISE } from './farthest.js';
import { isLimbNoWorse, isNoWorse, limbExcess } from './limb-check.js';
import { directionOfBone, pointedAt, type Limb, type LimbBone } from './limb.js';
import { asRead, rolledAsBent } from './read-limb.js';
import { legalDirection } from './solved.js';
import { angleBetween } from './two-bone-ik.js';

/** Lint measures between whole degrees and leaves one degree for that. This stays a tenth away from it. */
const ROUNDING_EXCESS = 0.9;

/** How much a displaced elbow counts beside a displaced hand: next to nothing beside one that must not move. */
const MIDDLE_SHARE = { aimed: 0.25, along: 0.25, held: 0.01 } as const;

/** Degrees of roll that no eye sees, as in `unwritten-rolls.ts`, and how much of the bone's own movement a roll may add to it. */
const UNSEEN = 10;
const ROLL_PER_TURN = 2;
/** Turned over by more than this in one call, a bone is seen to flip. Then the pull rather stops. */
const MOST_TURNED_OVER = 30;

/**
 * So many of the nearest roundings that the floor and the turn allow are looked at. What is farther off is worse than not to move. Those
 * that are not allowed do not count: for a target on the floor the nearest can all be a hair below it.
 */
const TRIES = 6;

/** Degrees that come from calculating and not from a pull. */
const UNTURNED = 1e-5;

/** The nearest whole number. A half goes away from zero, so that a number and its negative, a turn to the left and one to the right, are alike. */
export const nearestWhole = (value: number): number => Math.sign(value) * Math.round(Math.abs(value)) + 0;

const azimuthAndElevation = ([x, y, z]: Vec3): AimDirection =>
  ({ azimuth: radToDeg(Math.atan2(x, z)), elevation: radToDeg(Math.atan2(y, Math.hypot(x, z))) });

/** How many whole degrees on each side of a direction are tried. */
export type Choice = 1 | 2;

/** An angle that is whole but for the dust of calculating is taken as whole, or the dust would decide what is around it. */
const wholeAround = (angle: number, choice: Choice): readonly number[] => {
  const below = Math.floor(tidyDeg(angle));
  // Adding zero turns a negative zero into zero.
  return Array.from({ length: 2 * choice }, (_, i) => below + 1 - choice + i + 0);
};

/**
 * The whole degrees around an azimuth. They are counted outward, from the front to the side of the bone, so that left and right are mirror
 * images to the last number. A bone of the trunk or the head has the side to which it points, and one that points to neither
 * stays in the middle.
 */
const azimuthsAround = (azimuth: number, side: BoneDef['side'], choice: Choice): readonly number[] => {
  if (side === 'center' && Math.abs(Math.sin(degToRad(azimuth))) < NOISE) return [Math.round(azimuth)];
  const outward = side === 'right' || (side === 'center' && azimuth < 0) ? -1 : 1;
  return wholeAround(outward * azimuth, choice).map((degrees) => outward * degrees);
};

/** The whole degrees around a direction of this bone that is seen from the root. */
export const wholeDegreesAround = ({ side }: BoneDef, way: Vec3, choice: Choice): readonly AimDirection[] => {
  const { azimuth, elevation } = azimuthAndElevation(way);
  const elevations = wholeAround(elevation, choice).filter((degrees) => Math.abs(degrees) <= POLE_ELEVATION);
  return azimuthsAround(azimuth, side, choice).flatMap((a) =>
    elevations.map((e) => legalDirection({ azimuth: normalizeDeg(a), elevation: e })));
};

/** The twist, in whole degrees, that rolls an aimed bone as it is turned here, seen from the root. */
export const wholeTwist = (def: BoneDef, direction: AimDirection, turn: Quat): number =>
  nearestWhole(normalizeDeg(angleAbout(aimedTwistAxis(def), mulQuat(conjugateQuat(aimRotation(def, direction)), turn))));

const squared = (v: Vec3): number => dot3(v, v);

interface WholeBone {
  readonly direction: AimDirection;
  /** The direction in the room, and how far the end of the bone is from where it should be. */
  readonly way: Vec3;
  readonly miss: Vec3;
}

/**
 * What becomes of the hand or foot: `aimed` has a direction of its own to write, `along` hangs on the forearm by joint angles
 * and needs none, `held` stays as it lies in the room.
 */
export type HandRule = 'aimed' | 'along' | 'held';

export interface Rounding {
  /** The limb before the pull. */
  readonly before: Limb;
  readonly toRoot: Quat;
  readonly hand: HandRule;
  /** What else a rounded limb has to keep to, such as the floor. It may ask where its joints are, not how its bones are rolled. */
  readonly allows: (limb: Limb) => boolean;
}

/** A bone that did not turn keeps the numbers it has, whole or not. */
const directionsFor = ({ def }: LimbBone, now: Vec3, before: Vec3, { toRoot, hand }: Rounding): readonly AimDirection[] => {
  const way = rotateVec3(toRoot, now);
  if (angleBetween(now, before) > UNTURNED) return wholeDegreesAround(def, way, hand === 'held' ? 2 : 1);
  const { azimuth, elevation } = azimuthAndElevation(way);
  return [legalDirection({ azimuth: tidyDeg(azimuth), elevation: tidyDeg(elevation) })];
};

const wholeBone = (bone: LimbBone, before: LimbBone, length: number, rounding: Rounding): readonly WholeBone[] => {
  const now = directionOfBone(bone);
  return directionsFor(bone, now, directionOfBone(before), rounding).map((direction) => {
    const way = rotateVec3(conjugateQuat(rounding.toRoot), directionOf(direction));
    return { direction, way, miss: scale3(sub3(way, now), length) };
  });
};

type WholeLimb = readonly [WholeBone, WholeBone, WholeBone | null];

const missOf = ([upper, lower, hand]: WholeLimb, rule: HandRule): number => {
  const wrist = add3(upper.miss, lower.miss);
  const tip = hand === null ? wrist : add3(wrist, hand.miss);
  return squared(wrist) + squared(tip) + MIDDLE_SHARE[rule] * squared(upper.miss);
};

/** Every way to round the limb, the nearest first. */
const roundings = (limb: Limb, rounding: Rounding): readonly WholeLimb[] => {
  const around = (i: 0 | 1 | 2): readonly WholeBone[] => wholeBone(limb.bones[i], rounding.before.bones[i], limb.lengths[i], rounding);
  const [uppers, lowers, hands] = [around(0), around(1), rounding.hand === 'aimed' ? around(2) : [null]];
  return uppers.flatMap((upper) => lowers.flatMap((lower) => hands.map((end): WholeLimb => [upper, lower, end])))
    .map((whole) => ({ whole, miss: missOf(whole, rounding.hand) }))
    .sort((a, b) => a.miss - b.miss)
    .map(({ whole }) => whole);
};

/** A pull that is worked out: how the limb lies, and what to write for each bone that has a direction of its own. */
export interface WrittenLimb {
  readonly limb: Limb;
  readonly directions: readonly [AimDirection, AimDirection, AimDirection | null];
}

interface Written {
  readonly bone: LimbBone;
  readonly direction: AimDirection;
}

const withTwist = (bone: LimbBone, direction: AimDirection, toRoot: Quat, roll: Quat): Written => {
  const twisted = legalDirection({ ...direction, twist: wholeTwist(bone.def, direction, mulQuat(toRoot, roll)) });
  const orientation = mulQuat(conjugateQuat(toRoot), aimRotation(bone.def, twisted));
  return { direction: twisted, bone: { ...bone, orientation, drawn: orientation } };
};

/**
 * A bone without `twist` is rolled by a formula, and the formula turns it over at once where a small pull leads past one of
 * its breaks (`core/aim.ts`). Soles, palms, muscles and the face show that. `turn` is how far the bone itself went.
 */
export const isTurnedOver = ({ twist = 0 }: AimDirection, turn: number): boolean => Math.abs(twist) > UNSEEN + ROLL_PER_TURN * turn;

/** `kept`: the roll that is drawn is written for a bone that would turn over. `open`: nothing is written that nobody gave. */
type FreeRolls = 'kept' | 'open';

/** A bone whose roll shows gets the twist that keeps it. */
const writtenBone = (bone: LimbBone, before: LimbBone, direction: AimDirection, { toRoot, rolls }: { toRoot: Quat; rolls: FreeRolls }): Written => {
  if (!bone.free) return withTwist(bone, direction, toRoot, bone.orientation);
  const open = { direction, bone: { ...bone, drawn: mulQuat(conjugateQuat(toRoot), aimRotation(bone.def, direction)) } };
  if (rolls === 'open') return open;
  const twisted = withTwist(bone, direction, toRoot, bone.drawn);
  const turn = angleBetween(directionOfBone(before), directionOfBone(bone));
  return isTurnedOver(twisted.direction, turn) ? twisted : open;
};

/** The limb with its bones in these directions, before anybody asked how they are rolled. */
const pointedLimb = (limb: Limb, [first, second, third]: WholeLimb): Limb => {
  const [upper, lower, hand] = limb.bones;
  return { ...limb, bones: [pointedAt(upper, first.way), pointedAt(lower, second.way), third === null ? hand : pointedAt(hand, third.way)] };
};

/** The first of these roundings that the pull allows. A roll moves no joint, so that can be asked before it is worked out. */
const nearestAllowed = (limb: Limb, rounding: Rounding): readonly WholeLimb[] => {
  const nearest: WholeLimb[] = [];
  for (const whole of roundings(limb, rounding)) {
    if (rounding.allows(pointedLimb(limb, whole))) nearest.push(whole);
    if (nearest.length === TRIES) break;
  }
  return nearest;
};

/** A twist of 0 is not written, so whoever reads the file takes the roll for free, if the next bone has a direction too. */
const asInFile = ({ bone, direction }: Written, isNextAimed: 'next aimed' | 'next not aimed'): LimbBone =>
  ({ ...bone, free: isNextAimed === 'next aimed' && direction.twist === undefined });

/** The limb with its bones in these whole degrees. */
const written = (limb: Limb, { before, toRoot, hand: rule }: Rounding, whole: WholeLimb, rolls: FreeRolls): WrittenLimb => {
  const [first, second, third] = whole;
  const hand = limb.bones[2];
  const pointed = rolledAsBent(pointedLimb(limb, whole));
  const write = (i: 0 | 1 | 2, whole: WholeBone): Written =>
    writtenBone(pointed.bones[i], before.bones[i], whole.direction, { toRoot, rolls });
  const [a, b, c] = [write(0, first), write(1, second), third === null ? null : write(2, third)];
  return {
    limb: {
      ...pointed,
      bones: [asInFile(a, 'next aimed'), asInFile(b, rule === 'along' ? 'next not aimed' : 'next aimed'), c === null ? hand : asInFile(c, 'next aimed')],
    },
    directions: [a.direction, b.direction, c?.direction ?? null],
  };
};

/** The nearest rounding with which no joint is worse off than before, or null if there is none. */
export const inWholeDegrees = (limb: Limb, rounding: Rounding): WrittenLimb | null => {
  const before = limbExcess(rounding.before);
  const nearest = nearestAllowed(limb, rounding);
  const isSound = ({ limb: next }: WrittenLimb): boolean =>
    isLimbNoWorse(asRead(next, (excess) => isNoWorse(excess, before, ROUNDING_EXCESS)), before, ROUNDING_EXCESS);
  const kept = nearest.map((whole) => ({ whole, next: written(limb, rounding, whole, 'kept') }));
  const sound = kept.find(({ next }) => isSound(next));
  if (sound !== undefined) return sound.next;
  // What is left is a limb drawn with a roll no body has there. Without the roll that was kept it turns over, if only a little.
  const turnsOver = ({ directions }: WrittenLimb): number =>
    Math.max(0, ...limb.bones.map(({ free }, i) => (free ? Math.abs(directions[i]?.twist ?? 0) : 0)));
  const isSeldomSeen = (turn: number): boolean => turn > 0 && turn <= MOST_TURNED_OVER;
  return kept.filter(({ next }) => isSeldomSeen(turnsOver(next))).map(({ whole }) => written(limb, rounding, whole, 'open')).find(isSound) ?? null;
};

/** The pose with the directions of a pulled limb in it. */
export const withLimb = (pose: PoseSpecInput, { limb, directions }: WrittenLimb): PoseSpecInput =>
  limb.bones.reduce((edited, { def }, i) => {
    const direction = directions[i];
    return direction === null || direction === undefined ? edited : aimBone(edited, def.id, { twist: undefined, ...direction });
  }, pose);
