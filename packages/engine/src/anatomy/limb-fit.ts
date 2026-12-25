/**
 * How the joints of an aimed limb lie, although nobody said how its bones are turned about themselves.
 *
 * A direction without `twist` leaves the roll of a bone open. The solver takes one from a formula, and that one says
 * nothing about the pose: an arm overhead can come out half a turn away from the arm of a body. So a free roll is no
 * finding by itself. Here every free roll of a limb is turned until the whole limb is as near to a body as it gets, and
 * lint reports what is left: that is wrong however the bones are rolled. So the knee tells how the thigh is turned,
 * and the toes tell it for a straight leg.
 *
 * A roll is free when it is not written and nothing hangs on it: the bone is an arm, a leg or a girdle bone in `aim`
 * without `twist`, and the next bone of the limb is in `aim` too. The next bone would show the roll if it were not aimed.
 * In the trunk no roll is free, because the shoulders, the hips and the face show it.
 */
import { axisAngleDeg, conjugateQuat, mulQuat, type Quat } from '../core/quat.js';
import type { BoneDef, BoneId, JointRotation, KinematicPose, Rig, Skeleton } from '../core/types.js';
import { beyondRange, measuredJointAngles } from './decompose.js';
import { CHANNELS, ROM } from './rom.js';

/**
 * The search looks all the way round in steps of this many degrees, and from the best of them it walks on in ever smaller
 * steps. With 15 the sum of all degrees beyond a range came out at most 3.1 above the best found with 5, 10, 12 and 20, in
 * 864 limbs made from the bundled poses. With 30 it calls sound wrists impossible.
 */
const FIRST_STEP = 15;
const LAST_STEP = 0.02;
/** A step that gains less than this does not help. */
const NO_GAIN = 1e-6;
const ALL_ROUND = Array.from({ length: 360 / FIRST_STEP }, (_, i) => i * FIRST_STEP);

/**
 * What a joint costs that moves within its range, per degree squared: next to nothing, so it never hides a degree
 * beyond one. It decides between rolls that are equally possible, always in the same way.
 */
const PER_MOVEMENT = 1e-5;

interface LimbBone {
  readonly bone: BoneDef;
  readonly orientation: Quat;
  readonly free: boolean;
}

/** One way to roll the bones of a limb, up to the bone last added. */
interface Fit {
  readonly cost: number;
  readonly orientation: Quat;
  readonly rolls: readonly number[];
  readonly joints: readonly JointRotation[];
}

/**
 * How many degrees beyond a range are as bad as one degree of a movement the joint does not have. A knee does not give
 * sideways before the hip is turned as far as the shin asks, so the finding is named at the hip, where the mistake is.
 */
const PER_MISSING = 10;

const costOf = (bone: BoneDef, joint: JointRotation): number =>
  beyondRange(bone, joint) + PER_MISSING * (ROM[bone.id].abduct === undefined ? Math.abs(joint.abduct) : 0) +
  PER_MOVEMENT * CHANNELS.reduce((sum, channel) => sum + joint[channel] ** 2, 0);

const withBone = (fit: Fit, { bone }: LimbBone, orientation: Quat, roll: number): Fit => {
  const joint = measuredJointAngles(bone, mulQuat(conjugateQuat(fit.orientation), orientation));
  return { cost: fit.cost + costOf(bone, joint), orientation, rolls: [...fit.rolls, roll], joints: [...fit.joints, joint] };
};

/** The best way to add a bone at one roll. `fits` come cheapest first, and a joint costs nothing or more, so most need no look. */
const addBone = (fits: readonly Fit[], placed: LimbBone, roll: number): Fit => {
  const orientation = mulQuat(placed.orientation, axisAngleDeg(placed.bone.dir, roll));
  let best: Fit | undefined;
  for (const fit of fits) {
    if (best !== undefined && fit.cost >= best.cost) break;
    const next = withBone(fit, placed, orientation, roll);
    if (best === undefined || next.cost < best.cost) best = next;
  }
  if (best === undefined) throw new Error(`There is no way to roll a limb up to "${placed.bone.id}"`);
  return best;
};

/**
 * The best way to roll a limb, of all combinations of the rolls given for each bone. A bone feels what comes before it
 * only through its parent, so for each roll of a bone the best way to get there is enough.
 */
const bestOf = (base: Quat, limb: readonly LimbBone[], rollsOf: (index: number) => readonly number[]): Fit => {
  const start: Fit = { cost: 0, orientation: base, rolls: [], joints: [] };
  const [best = start] = limb.reduce<readonly Fit[]>((fits, placed, index) =>
    (placed.free ? rollsOf(index) : [0]).map((roll) => addBone(fits, placed, roll)).sort((a, b) => a.cost - b.cost), [start]);
  return best;
};

const isWithinRange = ({ joints }: Fit, limb: readonly LimbBone[]): boolean =>
  limb.every(({ bone }, index) => beyondRange(bone, joints[index] as JointRotation) === 0);

/** From one way to roll a limb to the best near it: a step for as long as one helps, then half the step. */
const walkOn = (from: Fit, base: Quat, limb: readonly LimbBone[]): Fit => {
  let best = from;
  let step = FIRST_STEP / 2;
  while (step > LAST_STEP) {
    const { rolls } = best;
    const next = bestOf(base, limb, (index) => [0, step, -step].map((more) => (rolls[index] ?? 0) + more));
    if (best.cost - next.cost > NO_GAIN) best = next;
    else step /= 2;
  }
  return best;
};

/** The joints of a limb, rolled as near to a body as its directions allow. `base` is how the bone it hangs on is turned. */
const fitLimb = (base: Quat, limb: readonly LimbBone[]): readonly JointRotation[] => {
  const drawn = bestOf(base, limb, () => [0]);
  if (isWithinRange(drawn, limb) || !limb.some(({ free }) => free)) return drawn.joints;
  const allRound = bestOf(base, limb, () => ALL_ROUND);
  return isWithinRange(allRound, limb) ? allRound.joints : walkOn(allRound, base, limb).joints;
};

/** The bones from the one given to the end of its limb. */
const limbFrom = (bone: BoneDef, rig: Rig): readonly BoneDef[] => {
  const next = rig.bones.find(({ parent }) => parent === bone.id);
  return next === undefined ? [bone] : [bone, ...limbFrom(next, rig)];
};

const isRollFree = (limb: readonly BoneDef[], index: number, aim: KinematicPose['aim']): boolean => {
  const [bone, next] = [limb[index], limb[index + 1]];
  if (bone === undefined || aim[bone.id] === undefined || aim[bone.id]?.twist !== undefined) return false;
  return next === undefined || aim[next.id] !== undefined;
};

/** The joints of every arm and leg, each from its girdle bone on. */
export const limbJoints = (skeleton: Skeleton, aim: KinematicPose['aim'], rig: Rig): ReadonlyMap<BoneId, JointRotation> => {
  const girdles = rig.bones.filter(({ side, group }) => side !== 'center' && group === 'torso');
  return new Map(girdles.flatMap((girdle) => {
    const limb = limbFrom(girdle, rig);
    const base = skeleton.bones[girdle.parent as BoneId].orientation;
    const joints = fitLimb(base, limb.map((bone, index) =>
      ({ bone, orientation: skeleton.bones[bone.id].orientation, free: isRollFree(limb, index, aim) })));
    return limb.map(({ id }, index) => [id, joints[index] as JointRotation] as const);
  }));
};
