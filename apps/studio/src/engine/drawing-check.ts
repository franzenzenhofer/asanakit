import { validatePose, type PoseSpec } from '@franzenzenhofer/asanakit-engine';

/**
 * Whether a figure is known not to be the asana it is meant to be: it breaks what its own file says must be true of it. Ask it of
 * a bundled asana only. A teacher may change a copy on purpose, and the claims of the original stay in it.
 */
export const isDrawnWrong = (pose: PoseSpec): boolean =>
  validatePose(pose).some(({ code }) => code === 'expect-false' || code === 'expect-order');
