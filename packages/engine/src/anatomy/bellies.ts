/**
 * The muscles on a solved figure, in space. Every belly turns with its bone, so the front of a thigh stays the
 * front of that thigh however the figure stands and whoever looks at it.
 */
import { rotateVec3 } from '../core/quat.js';
import { BONE_IDS, type BoneId, type BoneSegment, type Skeleton } from '../core/types.js';
import { add3, lerp3, normalize3, scale3, type Vec3 } from '../core/vec3.js';
import type { MuscleDef } from './muscles.js';

/** A round body of one thickness, bent along the quadratic curve from `start` over the control point `bow` to `end`. */
export interface Belly {
  readonly bone: BoneId;
  readonly start: Vec3;
  readonly bow: Vec3;
  readonly end: Vec3;
  readonly width: number;
  /** From the bone to the belly, at right angles to the bone. */
  readonly offset: Vec3;
}

/** How far a belly bows away from its bone, as a share of its thickness. */
const BOW = 0.35;

/** Toward the figure's left in the rest position, or toward its right. */
type Outward = 1 | -1;

const bellyOn = (bone: BoneSegment, muscle: MuscleDef, outward: Outward, scale: number): Belly => {
  const atRest: Vec3 = [outward * muscle.lateral, 0, muscle.sagittal];
  const offset = rotateVec3(bone.orientation, scale3(atRest, scale));
  const width = muscle.width * scale;
  const at = (t: number): Vec3 => add3(lerp3(bone.start, bone.end, t), offset);
  const bow = add3(at((muscle.t0 + muscle.t1) / 2), scale3(normalize3(offset), width * BOW));
  return { bone: bone.id, start: at(muscle.t0), bow, end: at(muscle.t1), width, offset };
};

const isBoneId = (id: string): id is BoneId => (BONE_IDS as readonly string[]).includes(id);

/** A limb muscle lies on both limbs, a trunk muscle on both sides of the middle, or once if it lies in the middle. */
export const belliesOf = (muscle: MuscleDef, { bones, scale }: Skeleton): Belly[] => {
  const base = muscle.bone;
  if (!isBoneId(base)) {
    return [bellyOn(bones[`${base}L`], muscle, 1, scale), bellyOn(bones[`${base}R`], muscle, -1, scale)];
  }
  const left = bellyOn(bones[base], muscle, 1, scale);
  return muscle.lateral === 0 ? [left] : [left, bellyOn(bones[base], muscle, -1, scale)];
};
