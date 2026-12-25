import { normalizeJoint } from '../core/joints.js';
import type { BoneId, JointRotation } from '../core/types.js';
import type { PoseSpecInput } from '../format/index.js';

export type FigureInput = NonNullable<PoseSpecInput['figure']>;
export type JointValueInput = NonNullable<FigureInput['joints']>[BoneId];

/** Read any authored joint value into the canonical flex/abduct/twist triple. */
export const readJoint = (value: JointValueInput): JointRotation => normalizeJoint(value ?? 0);

/** Write the canonical triple back in the most compact legal form; a joint at rest needs no entry. */
export const writeJoint = ({ flex, abduct, twist }: JointRotation): JointValueInput => {
  if (flex === 0 && abduct === 0 && twist === 0) return undefined;
  if (abduct === 0 && twist === 0) return flex;
  return {
    ...(flex === 0 ? {} : { flex }),
    ...(abduct === 0 ? {} : { abduct }),
    ...(twist === 0 ? {} : { twist }),
  };
};

/** The opposite-side bone, if this bone has one. */
export const counterpart = (bone: BoneId): BoneId | null => {
  if (bone.endsWith('L')) return `${bone.slice(0, -1)}R` as BoneId;
  if (bone.endsWith('R')) return `${bone.slice(0, -1)}L` as BoneId;
  return null;
};
