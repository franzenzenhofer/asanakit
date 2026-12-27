/**
 * How the bones of an arm or a leg are rolled, read from a pose that seldom says it.
 *
 * What the solver draws may be a roll no body has. A pull has to know which way the elbow bends and how far the shoulder is
 * turned. So the upper bone is rolled here as the bend shows it: the elbow is a hinge, and its axis stands at right angles to
 * both bones. Only a limb that is nearly straight shows no axis; there the roll is searched that a body has.
 */
import { freelyRolled } from '../anatomy/limb-fit.js';
import { aimedTwistAxis } from '../core/aim.js';
import { axisAngleDeg, mulQuat, quatOfAxes, rotateVec3, type Quat } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import type { BoneDef, BoneId } from '../core/types.js';
import { cross3, dot3, normalize3, type Vec3 } from '../core/vec3.js';
import { endExcess, isSound, limbExcess, total, upperExcess, type IsEnough } from './limb-check.js';
import { bendOf, directionOfBone, LIMB_BONES, type Limb, type LimbBone, type LimbRoot } from './limb.js';
import type { Posture } from './posture.js';

/** Bent less than this, in degrees, the whole degrees of a file say too little about the axis of the bend. */
const NEARLY_STRAIGHT = 10;
/** Bent less than this it has no axis at all. */
const STRAIGHT = 0.1;
/** The cosine of the 8 degrees by which rounding can make a written roll and the bend disagree. */
const ROLL_FITS = 0.99;
const ROLL_STEP = 15;
/** In degrees of twist, which are the same on both sides. Nearest to 0 first, so that the first of equally good rolls is the nearest to the drawn one. */
const ROLLS = Array.from({ length: 360 / ROLL_STEP }, (_, i) => Math.ceil(i / 2) * ROLL_STEP * (i % 2 === 0 ? 1 : -1));

const withUpper = (limb: Limb, orientation: Quat): Limb =>
  ({ ...limb, bones: [{ ...limb.bones[0], orientation }, limb.bones[1], limb.bones[2]] });

/** The upper bone rolled so that its hinge is the axis the limb is bent about. */
const rolledByBend = (limb: Limb): Limb => {
  const [upper, lower] = limb.bones;
  const [along, axis] = [directionOfBone(upper), normalize3(cross3(directionOfBone(upper), directionOfBone(lower)))];
  const { dir } = upper.def;
  const { flexAxis } = lower.def;
  return withUpper(limb, quatOfAxes([dir, flexAxis, cross3(dir, flexAxis)], [along, axis, cross3(along, axis)]));
};

/**
 * A nearly straight limb with the upper bone rolled as a body has it: as drawn, as the little bend says, or any other way. The
 * search ends with the first roll that is good enough.
 */
const rolledByBody = (limb: Limb, isEnough: IsEnough): Limb => {
  const roll = (from: Limb, degrees: number): Limb =>
    withUpper(from, mulQuat(from.bones[0].orientation, axisAngleDeg(aimedTwistAxis(from.bones[0].def), degrees)));
  const bent = bendOf(limb) > STRAIGHT ? [rolledByBend(limb), roll(rolledByBend(limb), 180)] : [];
  const drawn = limbExcess(limb);
  if (isEnough(drawn)) return limb;
  let [best, least] = [limb, total(drawn)];
  for (const next of [...bent, ...ROLLS.map((degrees) => roll(limb, degrees))]) {
    const upper = upperExcess(next);
    if (total(upper) >= least) continue;
    const excess = [...upper, ...endExcess(next)];
    if (isEnough(excess)) return next;
    if (total(excess) < least) [best, least] = [next, total(excess)];
  }
  return best;
};

/** The limb with the roll of its upper bone as a body has it, unless the pose says how it is rolled. */
const rolled = (limb: Limb, isEnough: IsEnough = isSound): Limb => {
  if (!limb.bones[0].free) return limb;
  return bendOf(limb) > NEARLY_STRAIGHT ? rolledByBend(limb) : rolledByBody(limb, isEnough);
};

/**
 * The limb after its bones were moved a little each, with the hinge at right angles to both again. A written roll that did
 * not fit the bend before is the author's word and stays.
 */
export const rolledAsBent = (limb: Limb): Limb => {
  if (bendOf(limb) <= NEARLY_STRAIGHT) return limb;
  const next = rolledByBend(limb);
  const hinge = (of: Limb): Vec3 => rotateVec3(of.bones[0].orientation, of.bones[1].def.flexAxis);
  const fits = dot3(hinge(limb), hinge(next)) > ROLL_FITS;
  return limb.bones[0].free || fits ? next : limb;
};

/** The limb as the next pull finds it in the pose: all it has is what is drawn. */
export const asRead = (limb: Limb, isEnough: IsEnough): Limb => {
  const [upper, lower, end] = limb.bones;
  const read = (bone: LimbBone): LimbBone => ({ ...bone, orientation: bone.drawn });
  return rolled({ ...limb, bones: [read(upper), read(lower), read(end)] }, isEnough);
};

const DEFS = new Map(DEFAULT_RIG.bones.map((def) => [def.id, def]));

export const limbOf = ({ skeleton, aim }: Posture, root: LimbRoot): Limb => {
  const free = freelyRolled(aim, DEFAULT_RIG);
  const [upper, lower, end] = LIMB_BONES[root];
  const boneOf = (id: BoneId): LimbBone => {
    const { orientation } = skeleton.bones[id];
    return { def: DEFS.get(id) as BoneDef, orientation, drawn: orientation, free: free.includes(id) };
  };
  return rolled({
    base: skeleton.bones[DEFS.get(upper)?.parent as BoneId].orientation,
    start: skeleton.bones[upper].start,
    bones: [boneOf(upper), boneOf(lower), boneOf(end)],
    lengths: [skeleton.bones[upper].length, skeleton.bones[lower].length, skeleton.bones[end].length],
  });
};
