import { canonicalPose, type PoseSpecInput } from '../format/index.js';

/** Whether two poses have the same content: what `contentHash` compares, but at once and without hashing. */
export const samePose = (a: PoseSpecInput, b: PoseSpecInput): boolean => canonicalPose(a) === canonicalPose(b);
