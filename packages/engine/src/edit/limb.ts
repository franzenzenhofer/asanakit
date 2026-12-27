/**
 * An arm or a leg as it lies in the room: its joints, and what a turn of its bones makes of it.
 *
 * The words are those of the arm. For a leg read hip for shoulder, knee for elbow, ankle for wrist and foot for hand.
 */
import { ROM } from '../anatomy/rom.js';
import { radToDeg } from '../core/angles.js';
import { axisAngleDeg, mulQuat, rotateVec3, rotationTo, type Quat } from '../core/quat.js';
import type { BoneDef, BoneId, LandmarkId } from '../core/types.js';
import { add3, cross3, dot3, len3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import { NOISE } from './farthest.js';
import { angleBetween, type LimbTurn, type Outward, type TwoBones } from './two-bone-ik.js';

/** The upper bone of each limb. */
export const LIMB_ROOTS = ['upperArmL', 'upperArmR', 'thighL', 'thighR'] as const;

export type LimbRoot = (typeof LIMB_ROOTS)[number];

/** The bones of each limb, from its start on. */
export const LIMB_BONES: Readonly<Record<LimbRoot, readonly [BoneId, BoneId, BoneId]>> = {
  upperArmL: ['upperArmL', 'forearmL', 'handL'],
  upperArmR: ['upperArmR', 'forearmR', 'handR'],
  thighL: ['thighL', 'shinL', 'footL'],
  thighR: ['thighR', 'shinR', 'footR'],
};

/** What the far ends of those bones are called. */
export const LIMB_JOINTS: Readonly<Record<LimbRoot, readonly [LandmarkId, LandmarkId, LandmarkId]>> = {
  upperArmL: ['elbowL', 'wristL', 'handTipL'],
  upperArmR: ['elbowR', 'wristR', 'handTipR'],
  thighL: ['kneeL', 'ankleL', 'toeL'],
  thighR: ['kneeR', 'ankleR', 'toeR'],
};

/** Which joint of the limb the finger holds. */
export type PulledJoint = 'middle' | 'wrist' | 'tip';

const PULLED_JOINTS = ['middle', 'wrist', 'tip'] as const;

/** The limb and the joint of it that a landmark is, or null for one of the trunk or the head. */
export const limbPointOf = (landmark: LandmarkId): { readonly root: LimbRoot; readonly joint: PulledJoint } | null => {
  const root = LIMB_ROOTS.find((id) => LIMB_JOINTS[id].includes(landmark));
  const joint = root === undefined ? undefined : PULLED_JOINTS[LIMB_JOINTS[root].indexOf(landmark)];
  return root === undefined || joint === undefined ? null : { root, joint };
};

/** A bone of a limb. `free` says that nothing shows how it is rolled, see `limb-fit.ts`. */
export interface LimbBone {
  readonly def: BoneDef;
  /** How it is turned in the room, with the roll that a body has there. */
  readonly orientation: Quat;
  /** The same with the roll that the picture shows. */
  readonly drawn: Quat;
  readonly free: boolean;
}

export interface Limb {
  /** How the bone it hangs on is turned. */
  readonly base: Quat;
  readonly start: Vec3;
  /** The upper arm or thigh, the forearm or shin, the hand or foot. */
  readonly bones: readonly [LimbBone, LimbBone, LimbBone];
  /** The length of each bone in the room. */
  readonly lengths: readonly [number, number, number];
}

export const directionOfBone = ({ def, orientation }: LimbBone): Vec3 => rotateVec3(orientation, def.dir);

/** From the start of each bone to its end. */
export const spansOf = ({ bones, lengths }: Limb): readonly [Vec3, Vec3, Vec3] => [
  scale3(directionOfBone(bones[0]), lengths[0]),
  scale3(directionOfBone(bones[1]), lengths[1]),
  scale3(directionOfBone(bones[2]), lengths[2]),
];

/** The far ends of the three bones: elbow, wrist and fingertips, or knee, ankle and toes. */
export const jointsOf = (limb: Limb): readonly [Vec3, Vec3, Vec3] => {
  const [upper, lower, end] = spansOf(limb);
  const middle = add3(limb.start, upper);
  const wrist = add3(middle, lower);
  return [middle, wrist, add3(wrist, end)];
};

/** The angle between the upper and the lower bone. */
export const bendOf = ({ bones: [upper, lower] }: Limb): number =>
  angleBetween(directionOfBone(upper), directionOfBone(lower));

export const outwardOf = ({ bones: [{ def }] }: Limb): Outward => (def.side === 'left' ? -1 : 1);

/** The limb as `two-bone-ik.ts` takes it, pulled at the wrist or ankle, or at the tip of the hand or foot. */
export const twoBonesOf = (limb: Limb, pulled: 'wrist' | 'tip'): TwoBones => {
  const [{ orientation }, { def }] = limb.bones;
  const [upper, lower, end] = spansOf(limb);
  const hinge = rotateVec3(orientation, def.flexAxis);
  const now = radToDeg(Math.atan2(dot3(hinge, cross3(upper, lower)), dot3(upper, lower)));
  const max = ROM[def.id].flex?.max ?? 0;
  return {
    toMiddle: upper,
    toEnd: pulled === 'wrist' ? lower : add3(lower, end),
    hinge,
    // A pull straightens a limb and stops there. One that is past straight already may stay so.
    bend: { now, min: Math.min(0, now), max: Math.max(max, now) },
    outward: outwardOf(limb),
  };
};

const turnedBone = (bone: LimbBone, turn: Quat): LimbBone =>
  ({ ...bone, orientation: mulQuat(turn, bone.orientation), drawn: mulQuat(turn, bone.drawn) });

/** The limb after a turn. The hand goes with the forearm, or keeps the way it lies in the room when it is held. */
export const turned = (limb: Limb, { upper, lower }: LimbTurn, hand: 'carried' | 'held' = 'carried'): Limb => {
  const [first, second, third] = limb.bones;
  return {
    ...limb,
    bones: [
      turnedBone(first, upper),
      turnedBone(second, lower),
      hand === 'held' ? third : turnedBone(third, lower),
    ],
  };
};

/** The bone pointing elsewhere, turned there the shortest way. */
export const pointedAt = (bone: LimbBone, direction: Vec3): LimbBone =>
  turnedBone(bone, rotationTo(directionOfBone(bone), direction));

export const lowestOf = (limb: Limb): number => Math.min(...jointsOf(limb).map(([, y]) => y));

/** What is left of the turn of a bone for rounding to whole degrees. */
export const ROUNDING_TURN = 1;

/** Whether no bone of the limb points elsewhere by more than so many degrees. */
export const isWithinTurn = (limb: Limb, before: Limb, degrees: number): boolean =>
  ([0, 1, 2] as const).every((i) => angleBetween(directionOfBone(limb.bones[i]), directionOfBone(before.bones[i])) <= degrees - NOISE);


/** How far the elbow may give way, and the shares of it that are tried, nearest first. */
export const MOST_SWIVEL = 90;
export const SWIVELS = [0, 0.25, -0.25, 0.5, -0.5, 1, -1];

/** Where the pulled joint is. */
export const pulledPoint = (limb: Limb, joint: PulledJoint): Vec3 =>
  jointsOf(limb)[{ middle: 0, wrist: 1, tip: 2 }[joint]] as Vec3;

/** Both bones turn as one. */
export const alike = (turn: Quat): LimbTurn => ({ upper: turn, lower: turn });

/**
 * The elbow gives way sideways: the limb turns about the line from its start to the pulled joint, which stays. The same number is the
 * same way on both sides: a positive one takes the knee of a standing leg outward.
 */
export const swivelled = (limb: Limb, joint: PulledJoint, degrees: number, hand: 'carried' | 'held' = 'carried'): Limb => {
  const [upper] = spansOf(limb);
  const line = joint === 'middle' ? upper : sub3(pulledPoint(limb, joint), limb.start);
  return degrees === 0 || len3(line) < NOISE ? limb : turned(limb, alike(axisAngleDeg(line, outwardOf(limb) * degrees)), hand);
};
