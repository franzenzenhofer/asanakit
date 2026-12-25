/**
 * The muscles on a solved figure, in space. Every belly turns with its bone, so the front of a thigh stays the
 * front of that thigh however the figure stands and whoever looks at it.
 */
import { rotateVec3 } from '../core/quat.js';
import { BONE_IDS, type BoneId, type BoneSegment, type Skeleton } from '../core/types.js';
import { add3, lerp3, normalize3, scale3, type Vec3 } from '../core/vec3.js';
import type { BoneBase, MuscleDef, MusclePiece } from './muscles.js';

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

/** How far a muscle of one piece bows away from its bone, as a share of its thickness. */
const BOW = 0.35;

/** Toward the figure's left in the rest position, or toward its right. */
type Outward = 1 | -1;

const isBoneId = (id: string): id is BoneId => (BONE_IDS as readonly string[]).includes(id);

/** The bone of this name on one side of the body, or the only one, in the middle. */
const boneOn = (base: BoneBase, outward: Outward): BoneId => {
  if (isBoneId(base)) return base;
  return outward === 1 ? `${base}L` : `${base}R`;
};

/** The bones that show a muscle where whole bones are coloured: one in the middle of the body, or both limbs. */
export const bonesShowing = ({ bone }: MuscleDef): BoneId[] => [...new Set([boneOn(bone, 1), boneOn(bone, -1)])];

interface Laid {
  readonly outward: Outward;
  readonly scale: number;
  /** Share of the thickness. */
  readonly bowing: number;
}

const bellyOn = (bone: BoneSegment, piece: MusclePiece, { outward, scale, bowing }: Laid): Belly => {
  const atRest: Vec3 = [outward * piece.lateral, 0, piece.sagittal];
  const offset = rotateVec3(bone.orientation, scale3(atRest, scale));
  const width = piece.width * scale;
  const at = (t: number): Vec3 => add3(lerp3(bone.start, bone.end, t), offset);
  const bow = add3(at((piece.t0 + piece.t1) / 2), scale3(normalize3(offset), width * bowing));
  return { bone: bone.id, start: at(piece.t0), bow, end: at(piece.t1), width, offset };
};

/**
 * At a bent joint the end of one piece and the beginning of the next lie apart, because each turns with its own
 * bone. They meet halfway, so a muscle has no gap however far the joint bends.
 */
const joined = (pieces: readonly Belly[]): Belly[] =>
  pieces.map((piece, i) => {
    const [before, after] = [pieces[i - 1], pieces[i + 1]];
    return {
      ...piece,
      start: before === undefined ? piece.start : lerp3(before.end, piece.start, 0.5),
      end: after === undefined ? piece.end : lerp3(piece.end, after.start, 0.5),
    };
  });

const isInTheMiddle = ({ bone, lateral }: MusclePiece): boolean => isBoneId(bone) && lateral === 0;

/** A limb muscle lies on both limbs, a trunk muscle on both sides of the middle, or once if it lies in the middle. */
export const belliesOf = ({ pieces }: MuscleDef, { bones, scale }: Skeleton): Belly[] => {
  const sides: readonly Outward[] = pieces.every(isInTheMiddle) ? [1] : [1, -1];
  // Pieces that each bowed would pinch the muscle in at the joint where they meet.
  const bowing = pieces.length === 1 ? BOW : 0;
  return sides.flatMap((outward) =>
    joined(pieces.map((piece) => bellyOn(bones[boneOn(piece.bone, outward)], piece, { outward, scale, bowing }))),
  );
};
