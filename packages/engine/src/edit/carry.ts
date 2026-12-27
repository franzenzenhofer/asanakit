/**
 * Turning one bone with everything that hangs on it, as one stiff piece: a hip that opens takes the knee and the foot along,
 * and none of the joints after it changes.
 *
 * What hangs on the bone by joint angles goes along by itself. What has a direction is turned here, for a direction counts from
 * the root and knows nothing of the bone it hangs on.
 */
import { freelyRolled } from '../anatomy/limb-fit.js';
import { directionOf } from '../core/aim.js';
import { conjugateQuat, mulQuat, rotateVec3, type Quat } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import type { AimDirection, BoneDef, BoneId } from '../core/types.js';
import type { PoseSpecInput } from '../format/index.js';
import { aimBone, figureOf, readDirection } from './bone.js';
import { postureOf, type Posture } from './posture.js';
import { legalDirection } from './solved.js';
import { angleBetween } from './two-bone-ik.js';
import { wholeDegreesAround, wholeTwist } from './whole-degrees.js';

/** Degrees that come from calculating and not from a turn. */
const UNTURNED = 1e-5;

export const definitionOf = (bone: BoneId): BoneDef => DEFAULT_RIG.bones.find(({ id }) => id === bone) as BoneDef;

/**
 * What becomes of the bones that hang on a turned one. `along`: they turn with it, but the legs stand where they stand when the
 * pelvis tilts over them. `still`: each keeps its direction. One that has joint angles goes along in any case.
 */
export type Rest = 'along' | 'still';

/** The bones that a turned bone takes along, from the inside out. */
export const hangingOn = (bone: BoneId, rest: Rest): readonly BoneId[] => {
  if (rest === 'still') return [];
  const isLeftStanding = (id: BoneId): boolean => bone === 'pelvis' && (id === 'thighL' || id === 'thighR');
  const from = (at: BoneId): readonly BoneId[] =>
    DEFAULT_RIG.bones.filter(({ id, parent }) => parent === at && !isLeftStanding(id)).flatMap(({ id }) => [id, ...from(id)]);
  return from(bone);
};

/** Whether nothing shows how a bone is rolled: a free one of a limb, or a neck under a head that is aimed itself. */
const isRollHidden = ({ aim }: Posture, bone: BoneId): boolean =>
  bone === 'neck' ? aim.head !== undefined && (aim.neck?.twist ?? 0) === 0 : freelyRolled(aim, DEFAULT_RIG).includes(bone);

/** The direction, in whole degrees, of an aimed bone that is turned so in the room. One that points where it did keeps its numbers. */
const directionFor = (posture: Posture, bone: BoneId, orientation: Quat): AimDirection => {
  const def = definitionOf(bone);
  const turn = mulQuat(posture.toRoot, orientation);
  const way = rotateVec3(turn, def.dir);
  const { azimuth, elevation } = readDirection(figureOf(posture.pose).aim?.[bone]);
  const now = { azimuth, elevation };
  const off = (direction: AimDirection): number => angleBetween(directionOf(direction), way);
  const plain = off(now) <= UNTURNED ? now
    : wholeDegreesAround(def, way, 1).reduce((best, next) => (off(next) < off(best) ? next : best));
  return isRollHidden(posture, bone) ? plain : legalDirection({ ...plain, twist: wholeTwist(def, plain, turn) });
};

/** The pose with those of the bones that are aimed turned by the same turn of the room. */
export const turnedInRoom = (posture: Posture, bones: readonly BoneId[], turn: Quat): PoseSpecInput =>
  bones.filter((bone) => posture.aim[bone] !== undefined).reduce((pose, bone) => {
    const direction = directionFor(posture, bone, mulQuat(turn, posture.skeleton.bones[bone].orientation));
    return aimBone(pose, bone, { twist: undefined, ...direction });
  }, posture.pose);

/** The turn of the room that a bone made from one pose to another. */
export const turnBetween = (before: Posture, after: PoseSpecInput, bone: BoneId): Quat =>
  mulQuat(postureOf(after).skeleton.bones[bone].orientation, conjugateQuat(before.skeleton.bones[bone].orientation));
