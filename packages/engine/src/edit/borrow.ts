import { CHANNELS } from '../anatomy/rom.js';
import type { BoneId, JointRotation } from '../core/types.js';
import type { PoseSpecInput } from '../format/index.js';
import { boneModeOf, figureOf, setBoneMode, setJoint } from './bone.js';
import { readJoint } from './joints.js';
import { withFewestTwists } from './unwritten-rolls.js';

/** The parts of the body a teacher names when one asana lends something to another: "arms from Tree". */
export type BodyRegion = 'arms' | 'legs' | 'upper-body' | 'head';

const HEAD: readonly BoneId[] = ['neck', 'head'];

/** With the collarbones: arms that reach up or forward take the shoulders along. */
const ARMS: readonly BoneId[] = [
  'clavicleL', 'upperArmL', 'forearmL', 'handL', 'clavicleR', 'upperArmR', 'forearmR', 'handR',
];

/** With the hip bones, which carry the hip joints: a hip that is hiked or moved forward belongs to the stance. */
const LEGS: readonly BoneId[] = ['hipL', 'thighL', 'shinL', 'footL', 'hipR', 'thighR', 'shinR', 'footR'];

/**
 * The bones of each region. The chest (`thorax`) carries the arms and the head, the `pelvis`
 * carries the legs and the upper body. The pelvis itself is in no region: it says how the
 * whole figure is tilted, and that stays with the pose that borrows.
 *
 * Every bone of a region hangs off its carrier or off another bone of the same region.
 */
const REGION_BONES: Readonly<Record<BodyRegion, readonly BoneId[]>> = {
  arms: ARMS,
  legs: LEGS,
  'upper-body': ['spine', 'thorax', ...HEAD, ...ARMS],
  head: HEAD,
};

/** The angles of a bone against its parent, also when the pose gives the bone by a direction. */
const jointOf = (pose: PoseSpecInput, bone: BoneId): JointRotation =>
  readJoint(figureOf(setBoneMode(pose, bone, 'joint')).joints?.[bone]);

const withAngles = (pose: PoseSpecInput, bone: BoneId, angles: JointRotation): PoseSpecInput =>
  CHANNELS.reduce((edited, channel) => setJoint(edited, bone, channel, angles[channel]), pose);

/**
 * The pose with one region of the body as it is in the donor, seen from the bone that carries
 * the region. So arms raised beside the ears stay beside the ears of a trunk that leans.
 *
 * Joint angles count from the parent bone. From the carrier outward they are the whole region,
 * whatever the rest of the body does, so they are what is carried over. Then each bone is given
 * the way the donor gives it, by angles or by a direction: angles read off an aimed knee would
 * hold sideways bends that the check of written angles refuses.
 *
 * A roll the donor did not write is not written here either where that can be helped: `unwritten-rolls.ts` says how.
 *
 * Everything else stays as it is in the borrowing pose, `contact` too: which parts are meant to
 * touch the floor is the author's word, and `validatePose` names each one that no longer does.
 */
export const borrowRegion = (pose: PoseSpecInput, donor: PoseSpecInput, region: BodyRegion): PoseSpecInput => {
  const bones = REGION_BONES[region];
  const posed = bones.reduce((edited, bone) => withAngles(edited, bone, jointOf(donor, bone)), pose);
  const given = bones.reduce((edited, bone) => setBoneMode(edited, bone, boneModeOf(donor, bone)), posed);
  return withFewestTwists(given, donor, bones);
};
