import type { ExpandedStep, PoseSpec } from '../format/index.js';

/** The other side is another picture, so it needs an id of its own next to the first one. */
const idOf = ({ pose, side }: ExpandedStep): string => (side === 'right' ? `${pose.id}-right` : pose.id);

/**
 * Every pose of a practice once, in the order of its first step and with the name that step gives it.
 * A practice repeats poses; a gallery of them does not.
 */
export const distinctPoses = (steps: readonly ExpandedStep[]): PoseSpec[] => {
  const poses = new Map<string, PoseSpec>();
  for (const step of steps) {
    const id = idOf(step);
    if (!poses.has(id)) poses.set(id, { ...step.pose, id, name: step.label });
  }
  return [...poses.values()];
};
