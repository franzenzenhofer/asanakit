/**
 * Where a body meets the floor. The solver puts the lowest joint of a figure on the floor, and a body is thicker than its joints:
 * the hip joints of somebody who sits are a hand's breadth above the mat, and the seat is on it. So how far a part is from the
 * floor is measured at its surface, and here only: grounding, `contact` and `expect` all ask this file.
 */
import { HAND_AND_FOOT_PIECES, LIMB_RADII, type BodyPart } from './body.js';
import { bodyPieces, headPiece, rootBall, trunkSections } from './body-pieces.js';
import { ballAt, lowestHeight, partOnBone, type Ellipsoid } from './ellipsoid.js';
import { STATIONS_PER_BONE } from './spine-curve.js';
import type { BoneId, LandmarkId, Skeleton } from './types.js';

/** How low the surface of a part of the body reaches, in the room. */
type LowestOf = (skeleton: Skeleton) => number;

/** The joints of the spine as stations of its curve, counted from the hips. */
const [HIPS, WAIST, RIBS, SHOULDER_LINE] = [0, 1, 2, 3].map((joint) => joint * STATIONS_PER_BONE) as [number, number, number, number];

const trunkFrom = (from: number, to: number): LowestOf => (skeleton) => lowestHeight(trunkSections(skeleton).slice(from, to + 1));

/** The seat: both buttocks and what is between them. */
const seat: LowestOf = (skeleton) =>
  lowestHeight([rootBall(skeleton, 'thighL'), rootBall(skeleton, 'thighR'), trunkSections(skeleton)[HIPS] as Ellipsoid]);

/**
 * A shoulder lies on its joint or on its blade, whichever is lower. The blade is halfway from the joint to the spine at the height of
 * the armpit. On a flat back the ball of the joint, which is thinner than the chest, hangs in the air.
 */
const shoulder = (upperArm: BoneId): LowestOf => (skeleton) => {
  const [joint, armpit] = [rootBall(skeleton, upperArm), trunkSections(skeleton)[(RIBS + SHOULDER_LINE) / 2] as Ellipsoid].map((round) => lowestHeight([round])) as [number, number];
  return Math.min(joint, (joint + armpit) / 2);
};

/** An elbow, a wrist or a knee: the ball at the end of the bone above it. */
const jointAfter = (bone: BoneId): LowestOf => ({ bones, scale }) =>
  lowestHeight([ballAt(bones[bone].end, (LIMB_RADII[bone]?.end ?? 0) * scale)]);

/** The heel with the ankle, the front of the foot, or the fingers: some of the parts in the table of hands and feet. */
const partsOf = (bone: BoneId, pick: (pieces: readonly (readonly BodyPart[])[]) => readonly BodyPart[]): LowestOf => ({ bones, scale }) =>
  lowestHeight(pick(HAND_AND_FOOT_PIECES[bone] ?? []).map((part) => partOnBone(bones[bone], part, scale)));

const heel = (foot: BoneId): LowestOf => partsOf(foot, ([back = []]) => back.slice(0, 2));
const toes = (foot: BoneId): LowestOf => partsOf(foot, ([, front = []]) => front);
const fingers = (hand: BoneId): LowestOf => partsOf(hand, ([, front = []]) => front.slice(1));

/** What part of the body each landmark stands for. The crown is a point of the skull; `headCenter` is the skull, whichever side of it is down. */
const PARTS: Readonly<Record<LandmarkId, LowestOf>> = {
  hipCenter: seat,
  waist: trunkFrom(WAIST, WAIST),
  chest: trunkFrom(RIBS, SHOULDER_LINE),
  neckBase: trunkFrom(SHOULDER_LINE, SHOULDER_LINE),
  headCenter: (skeleton) => lowestHeight(headPiece(skeleton).ellipsoids),
  headTop: ({ landmarks }) => landmarks.headTop[1],
  hipJointL: (skeleton) => lowestHeight([rootBall(skeleton, 'thighL')]),
  hipJointR: (skeleton) => lowestHeight([rootBall(skeleton, 'thighR')]),
  shoulderL: shoulder('upperArmL'),
  shoulderR: shoulder('upperArmR'),
  elbowL: jointAfter('upperArmL'),
  elbowR: jointAfter('upperArmR'),
  wristL: jointAfter('forearmL'),
  wristR: jointAfter('forearmR'),
  handTipL: fingers('handL'),
  handTipR: fingers('handR'),
  kneeL: jointAfter('thighL'),
  kneeR: jointAfter('thighR'),
  ankleL: heel('footL'),
  ankleR: heel('footR'),
  toeL: toes('footL'),
  toeR: toes('footR'),
};

/** The height of the lowest place of the body without some of its bones. */
export const lowestPointWithout = (skeleton: Skeleton, left: readonly BoneId[]): number =>
  Math.min(...bodyPieces(skeleton).filter(({ bone }) => !left.includes(bone)).map(({ ellipsoids }) => lowestHeight(ellipsoids)));

/** The height of the lowest place of the whole body. */
export const lowestPoint = (skeleton: Skeleton): number => lowestPointWithout(skeleton, []);

/** The height of the lowest place of one part. */
export const lowestPointOf = (skeleton: Skeleton, landmark: LandmarkId): number => PARTS[landmark](skeleton);

/**
 * The height of the floor for this skeleton. Under a lying body it is as much below 0 as the body is thicker than its joints, which is how
 * far a picture raises the figure. A body that floats and one that was posed under the floor have the floor of the room.
 */
export const floorUnder = (skeleton: Skeleton): number =>
  Math.min(0, lowestPoint(skeleton) - Math.min(0, skeleton.bounds.minY));

/** How far a part is above the floor. Below it the height is negative. */
export const heightOverFloor = (skeleton: Skeleton, landmark: LandmarkId): number => lowestPointOf(skeleton, landmark) - floorUnder(skeleton);
