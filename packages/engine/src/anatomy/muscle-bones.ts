import { BONE_IDS, type BoneId } from '../core/types.js';
import type { BoneBase, MuscleDef } from './muscles.js';

/** Toward the figure's left in the rest position, or toward its right. */
export type Outward = 1 | -1;

const isBoneId = (id: string): id is BoneId => (BONE_IDS as readonly string[]).includes(id);

/** Whether there is one bone of this name, in the middle of the body, and not one on each side. */
export const isInTheMiddle = (base: BoneBase): boolean => isBoneId(base);

/** The bone of this name on one side of the body, or the only one, in the middle. */
export const boneOn = (base: BoneBase, outward: Outward): BoneId => {
  if (isBoneId(base)) return base;
  return outward === 1 ? `${base}L` : `${base}R`;
};

/** The bones that show a muscle where whole bones are coloured: one in the middle of the body, or both limbs. */
export const bonesShowing = ({ bone }: MuscleDef): BoneId[] => [...new Set([boneOn(bone, 1), boneOn(bone, -1)])];
