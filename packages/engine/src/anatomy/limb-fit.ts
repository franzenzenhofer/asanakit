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
import { normalizeDeg, radToDeg } from '../core/angles.js';
import { axisAngleDeg, conjugateQuat, mulQuat, rotateVec3, type Quat } from '../core/quat.js';
import type { BoneDef, BoneId, JointRotation, KinematicPose, Rig, Skeleton } from '../core/types.js';
import { beyondRange, measuredJointAngles } from './decompose.js';
import { cross3, dot3 } from '../core/vec3.js';
import { CHANNELS, isHinge, ROM } from './rom.js';

/**
 * The search looks all the way round in steps of this many degrees, and from the best of every valley it walks on in ever smaller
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
export const PER_MISSING = 10;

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

type RollsOf = (index: number) => readonly number[];

/**
 * The best way to roll a limb for each roll of its last free bone, of all combinations of the rolls given, cheapest first. A bone
 * feels what comes before it only through its parent, so for each roll of a bone the best way to get there is enough.
 */
const fitsOf = (base: Quat, limb: readonly LimbBone[], rollsOf: RollsOf): readonly Fit[] => {
  const start: Fit = { cost: 0, orientation: base, rolls: [], joints: [] };
  return limb.reduce<readonly Fit[]>((fits, placed, index) =>
    (placed.free ? rollsOf(index).map((roll) => addBone(fits, placed, roll)) : fits.map((fit) => withBone(fit, placed, placed.orientation, 0)))
      .sort((a, b) => a.cost - b.cost), [start]);
};

const bestOf = (base: Quat, limb: readonly LimbBone[], rollsOf: RollsOf): Fit => {
  const [best] = fitsOf(base, limb, rollsOf);
  if (best === undefined) throw new Error('There is no way to roll a limb');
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

/**
 * The two rolls of a bone with which the knee or elbow after it bends about its axis alone. No other roll is possible for a
 * limb that is clearly bent, and the steps all round can miss them by so much that the search ends somewhere else.
 */
const rollsOntoHinge = ({ bone, orientation }: LimbBone, next: LimbBone | undefined): readonly number[] => {
  if (next === undefined || !isHinge(next.bone.id)) return [];
  const [along, onward] = [rotateVec3(orientation, bone.dir), rotateVec3(next.orientation, next.bone.dir)];
  const [axis, hinge] = [cross3(along, onward), rotateVec3(orientation, next.bone.flexAxis)];
  if (dot3(axis, axis) < NO_GAIN) return [];
  const roll = radToDeg(Math.atan2(dot3(along, cross3(hinge, axis)), dot3(hinge, axis)));
  return [roll, roll + 180];
};

/**
 * The rolls all the way round, once for each way to bend the knee or elbow: a bone above it is rolled so that it bends, or half a turn
 * from there, so that it bends the wrong way. The search looks at both, or the cheaper one would hide the other.
 */
const waysRound = (limb: readonly LimbBone[]): readonly RollsOf[] => {
  const above = limb.findIndex(({ free }, index) => free && rollsOntoHinge(limb[index] as LimbBone, limb[index + 1]).length > 0);
  if (above === -1) return [(): readonly number[] => ALL_ROUND];
  return rollsOntoHinge(limb[above] as LimbBone, limb[above + 1]).map((onto): RollsOf => {
    const half = [onto, ...ALL_ROUND.filter((roll) => Math.abs(normalizeDeg(roll - onto)) <= 90)];
    return (index) => (index === above ? half : ALL_ROUND);
  });
};

/** The fits that are cheaper than those a step beside them. `fits` come cheapest first, and `last`, the last free bone, tells them apart. */
const valleysOf = (fits: readonly Fit[], last: number): readonly Fit[] => {
  const apart = (a: Fit, b: Fit): number => Math.abs(normalizeDeg((a.rolls[last] ?? 0) - (b.rolls[last] ?? 0)));
  return fits.filter((fit, i) => fits.slice(0, i).every((cheaper) => apart(fit, cheaper) > FIRST_STEP));
};

/**
 * From every valley to its lowest point, and of these the lowest. A forearm at the end of its turn can hold a hand that is bent far
 * back in a way less than a degree wide: every step beside that costs more than the hand bent to the palm, half a turn away, which
 * goes less far. So the cheapest step does not say in which valley a body lies.
 */
const lowestFrom = (valleys: readonly Fit[], base: Quat, limb: readonly LimbBone[]): Fit => {
  let best: Fit | undefined;
  for (const valley of valleys) {
    const next = walkOn(valley, base, limb);
    if (isWithinRange(next, limb)) return next;
    if (best === undefined || best.cost - next.cost > NO_GAIN) best = next;
  }
  if (best === undefined) throw new Error('There is no valley to walk on from');
  return best;
};

/** A limb rolled as near to a body as its directions allow. `base` is how the bone it hangs on is turned. */
const fitLimb = (base: Quat, limb: readonly LimbBone[]): Fit => {
  const drawn = bestOf(base, limb, () => [0]);
  const last = limb.findLastIndex(({ free }) => free);
  if (isWithinRange(drawn, limb) || last === -1) return drawn;
  const valleys = waysRound(limb).flatMap((rollsOf) => valleysOf(fitsOf(base, limb, rollsOf), last)).sort((a, b) => a.cost - b.cost);
  return valleys.find((fit) => isWithinRange(fit, limb)) ?? lowestFrom(valleys, base, limb);
};

/** The bones from the one given to the end of its limb. */
const limbFrom = (bone: BoneDef, rig: Rig): readonly BoneDef[] => {
  const next = rig.bones.find(({ parent }) => parent === bone.id);
  return next === undefined ? [bone] : [bone, ...limbFrom(next, rig)];
};

/** Whether the roll of a bone is nobody's word. A `twist` of 0 is the default, so it says no more than none at all. */
const isRollFree = (limb: readonly BoneDef[], index: number, aim: KinematicPose['aim']): boolean => {
  const [bone, next] = [limb[index], limb[index + 1]];
  if (bone === undefined || aim[bone.id] === undefined || (aim[bone.id]?.twist ?? 0) !== 0) return false;
  return next === undefined || aim[next.id] !== undefined;
};

/** Every arm and leg, each from its girdle bone on. */
const limbsOf = (rig: Rig): readonly (readonly BoneDef[])[] =>
  rig.bones.filter(({ side, group }) => side !== 'center' && group === 'torso').map((girdle) => limbFrom(girdle, rig));

/** The bones whose roll is free. */
export const freelyRolled = (aim: KinematicPose['aim'], rig: Rig): readonly BoneId[] =>
  limbsOf(rig).flatMap((bones) => bones.filter((_, index) => isRollFree(bones, index, aim)).map(({ id }) => id));

/** Every arm and leg with its best fit. */
const fittedLimbs = (skeleton: Skeleton, aim: KinematicPose['aim'], rig: Rig): readonly { limb: readonly LimbBone[]; fit: Fit }[] => {
  return limbsOf(rig).map((bones) => {
    const limb = bones.map((bone, index) =>
      ({ bone, orientation: skeleton.bones[bone.id].orientation, free: isRollFree(bones, index, aim) }));
    return { limb, fit: fitLimb(skeleton.bones[bones[0]?.parent as BoneId].orientation, limb) };
  });
};

/** The joints of every arm and leg. */
export const limbJoints = (skeleton: Skeleton, aim: KinematicPose['aim'], rig: Rig): ReadonlyMap<BoneId, JointRotation> =>
  new Map(fittedLimbs(skeleton, aim, rig).flatMap(({ limb, fit }) =>
    limb.map(({ bone }, index) => [bone.id, fit.joints[index] as JointRotation] as const)));

/** An arm or a leg, and for each of its free rolls the degrees about `dir` from the solved roll to the one that fits best. */
export interface LimbRolls {
  readonly bones: readonly BoneId[];
  readonly rolls: ReadonlyMap<BoneId, number>;
}

export const limbRolls = (skeleton: Skeleton, aim: KinematicPose['aim'], rig: Rig): readonly LimbRolls[] =>
  fittedLimbs(skeleton, aim, rig).map(({ limb, fit }) => ({
    bones: limb.map(({ bone }) => bone.id),
    rolls: new Map(limb.flatMap(({ bone, free }, index) => (free ? [[bone.id, fit.rolls[index] ?? 0] as const] : []))),
  }));
