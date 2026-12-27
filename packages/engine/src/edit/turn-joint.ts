/**
 * One tap on a button: a joint turned by some degrees, whichever way the pose gives the bone, as a body does it.
 *
 * What hangs on the joint goes along, and hands and feet of other limbs that are on the floor stay there. A knee or an elbow over
 * a planted foot or hand bends the other way round: the foot stays and the hips move, as when somebody sinks into a lunge. Only
 * where the trunk is held itself, the foot slides along the floor.
 */
import { isHinge, rangeAt, type Channel } from '../anatomy/rom.js';
import { isSymmetric } from '../anatomy/symmetry.js';
import { degToRad } from '../core/angles.js';
import { BONE_IDS, mirrorId, sideOf, type BoneId, type JointRotation, type LandmarkId } from '../core/types.js';
import { completePose, requireWhole, type PoseSpecInput } from '../format/index.js';
import { figureOf, setBoneMode, withBoneOf } from './bone.js';
import { dragLandmark, mirroredFigure } from './drag.js';
import { bendOver } from './drag-hips.js';
import { LIMB_BONES, LIMB_JOINTS, LIMB_ROOTS, type LimbRoot } from './limb.js';
import { measuredJoint } from './limited.js';
import { postureOf, type Posture } from './posture.js';
import { withPlantedBack } from './put-back.js';
import { nearestAtHeight, onFloorIn } from './put-at.js';
import { nearestWhole } from './whole-degrees.js';

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** A tap goes all the way at once. */
const WHOLE_WAY = 180;
/** Whole degrees of three bones miss an angle by less than this. */
const ROUNDED = 2;

const rangeOf = (posture: Posture, bone: BoneId, channel: Channel): { min: number; max: number } => {
  const range = rangeAt(bone, channel, measuredJoint(posture, bone).angles.flex);
  if (range === undefined) throw new Error(`"${bone}" has no "${channel}": its joint cannot do that.`);
  // Knee and elbow stop at straight. The slack beyond it is for lint.
  const min = isHinge(bone) && channel === 'flex' ? 0 : range.min;
  return { min: Math.ceil(min), max: Math.floor(range.max) };
};

const angleIn = (posture: Posture, bone: BoneId, channel: Channel): number =>
  nearestWhole(measuredJoint(posture, bone).angles[channel]);

/** The angle after a turn. One that is beyond the range already goes back from there and never further out. */
const angleAfter = (now: number, delta: number, { min, max }: { min: number; max: number }): number =>
  clamp(now + delta, Math.min(min, now), Math.max(max, now));

/** The angle of a joint in whole degrees, as lint measures it, and how far it goes. */
export interface JointAngle {
  readonly value: number;
  readonly min: number;
  readonly max: number;
}

export const jointAngle = (pose: PoseSpecInput, bone: BoneId, channel: Channel): JointAngle => {
  requireWhole(pose, 'a joint');
  const posture = postureOf(pose);
  return { value: angleIn(posture, bone, channel), ...rangeOf(posture, bone, channel) };
};

const limbWith = (bone: BoneId): LimbRoot | undefined => LIMB_ROOTS.find((root) => LIMB_BONES[root].includes(bone));

interface Turn {
  readonly bone: BoneId;
  readonly channel: Channel;
  readonly from: number;
  readonly to: number;
}

/** The pose with its hand or foot turned in the room as it is in another one. */
const withEndOf = (pose: PoseSpecInput, root: LimbRoot, other: PoseSpecInput): PoseSpecInput => {
  const end = LIMB_BONES[root][2];
  return withBoneOf(pose, end, figureOf(setBoneMode(other, end, 'aim')));
};

/** What hangs on the joint goes along. Where the floor is in the way of that, the hand or foot stays level instead. */
type End = 'along' | 'level';

/** The joint alone, with what hangs on it. Whatever else is on the floor stays there. */
const turnedFreely = (posture: Posture, { bone, channel, to }: Turn, end: End): PoseSpecInput => {
  const { angles, turnedTo } = measuredJoint(posture, bone);
  const next: JointRotation = { ...angles, [channel]: to };
  const root = limbWith(bone);
  const own: readonly LandmarkId[] = root === undefined ? [] : LIMB_JOINTS[root];
  const contact = posture.pose.contact?.filter((id) => !own.includes(id)) ?? [];
  const turned = turnedTo(next, 'along');
  const changed = root === undefined || end === 'along' ? turned : withEndOf(turned, root, posture.pose);
  return withPlantedBack({ ...posture, pose: { ...posture.pose, contact } }, changed);
};

/** How far wrist and shoulder, or ankle and hip, are from each other when the limb is bent by so much. */
const distanceBent = ({ skeleton: { bones } }: Posture, root: LimbRoot, degrees: number): number => {
  const [upper, lower] = [bones[LIMB_BONES[root][0]].length, bones[LIMB_BONES[root][1]].length];
  return Math.sqrt(upper ** 2 + lower ** 2 + 2 * upper * lower * Math.cos(degToRad(degrees)));
};

const isThere = (pose: PoseSpecInput, { bone, channel, from, to }: Turn): boolean => {
  const missed = Math.abs(angleIn(postureOf(pose), bone, channel) - to);
  return missed <= ROUNDED && missed < Math.abs(from - to);
};

/**
 * The hips move over the planted hands and feet until each of these limbs is bent as asked, or null if they do not get there. The
 * other planted limbs keep their bend if that is possible: a back leg that is straight stays so.
 */
const bentOver = (posture: Posture, turns: readonly Turn[], planted: readonly LandmarkId[]): PoseSpecInput | null => {
  const bends = turns.flatMap(({ bone, to }) => {
    const root = limbWith(bone);
    return root === undefined ? [] : [{ root, degrees: to, distance: distanceBent(posture, root, to) }];
  });
  for (const others of ['stay', 'follow'] as const) {
    const next = bendOver(posture, planted, { bends, others });
    if (turns.every((turn) => isThere(next, turn))) return next;
  }
  return null;
};

/** The planted hand or foot goes along the floor, to or from the body, and lies there as it did. */
const slid = (posture: Posture, turn: Turn, root: LimbRoot): PoseSpecInput | null => {
  const [middle, wrist, tip] = LIMB_JOINTS[root] as readonly [LandmarkId, `wrist${'L' | 'R'}`, LandmarkId];
  const { landmarks, bones } = posture.skeleton;
  const planted = onFloorIn(posture).filter((id) => ![middle, wrist, tip].includes(id));
  const distance = distanceBent(posture, root, turn.to);
  const target = nearestAtHeight(landmarks[wrist], bones[root].start, { min: distance, max: distance });
  const next = withEndOf(dragLandmark(posture.pose, wrist, target, { planted, maxTurn: WHOLE_WAY }), root, posture.pose);
  return isThere(next, turn) ? next : null;
};

const turnedOne = (pose: PoseSpecInput, turn: Turn): PoseSpecInput => {
  const posture = postureOf(pose);
  const root = limbWith(turn.bone);
  const alongFloor = root !== undefined && isBentOverFloor(posture, turn) ? slid(posture, turn, root) : null;
  if (alongFloor !== null) return alongFloor;
  for (const end of ['along', 'level'] as const) {
    const next = turnedFreely(posture, turn, end);
    if (isThere(next, turn)) return next;
  }
  // The floor or the rest of the body is in the way. No other angle is made up instead.
  return pose;
};

/** Whether this is the bend of a limb whose hand or foot is on the floor. */
const isBentOverFloor = (posture: Posture, { bone, channel }: Turn): boolean => {
  const root = limbWith(bone);
  if (root === undefined || channel !== 'flex' || bone !== LIMB_BONES[root][1]) return false;
  const [, wrist, tip] = LIMB_JOINTS[root];
  const onFloor = onFloorIn(posture);
  return onFloor.includes(wrist) || onFloor.includes(tip);
};

/** The limbs of the other side as those of the side of this bone. What was alike stays so, though each side is rounded for itself. */
const alikeAgain = (pose: PoseSpecInput, bone: BoneId): PoseSpecInput => {
  const image = figureOf(mirroredFigure(pose));
  const others = BONE_IDS.filter((id) => mirrorId(id) !== id && sideOf(id) !== sideOf(bone));
  return others.reduce((edited, id) => withBoneOf(edited, id, image), pose);
};

export interface JointTurn {
  /** Degrees, in the direction that `ROM` calls positive. */
  readonly by: number;
  /** Turn the same joint of the other side as well, the mirrored way. The trunk and the head have no other side. */
  readonly bothSides?: boolean;
}

/**
 * The pose with a joint turned by so many degrees, and the same pose where the joint is at the end of its range or cannot get there. The other angles of
 * the joint stay. A bone that has a direction keeps one, in whole degrees, so an angle can miss by a degree.
 */
export const turnJoint = (pose: PoseSpecInput, bone: BoneId, channel: Channel, { by, bothSides = false }: JointTurn): PoseSpecInput => {
  requireWhole(pose, 'a joint');
  const posture = postureOf(pose);
  const bones = bothSides && mirrorId(bone) !== bone ? [bone, mirrorId(bone)] : [bone];
  const turns = bones.flatMap((id): Turn[] => {
    const from = angleIn(posture, id, channel);
    const to = angleAfter(from, by, rangeOf(posture, id, channel));
    return to === from ? [] : [{ bone: id, channel, from, to }];
  });
  if (turns.length === 0) return pose;
  const over = turns.every((turn) => isBentOverFloor(posture, turn)) ? bentOver(posture, turns, onFloorIn(posture)) : null;
  const next = over ?? turns.reduce(turnedOne, pose);
  return next !== pose && bones.length > 1 && isSymmetric(completePose(pose)) ? alikeAgain(next, bone) : next;
};
