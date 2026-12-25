import type { ExpandedStep, PoseSpec } from '../format/index.js';

/** The two sides of a pose are two pictures, so each has an id of its own. */
const idOf = ({ id, shows }: PoseSpec): string => (shows === undefined ? id : `${id}-${shows}`);

/**
 * Every pose of a practice once, in the order of its first step and with the name that step gives it.
 * A practice repeats poses; a gallery of them does not.
 */
export const distinctPoses = (steps: readonly ExpandedStep[]): PoseSpec[] => {
  const poses = new Map<string, PoseSpec>();
  for (const step of steps) {
    const id = idOf(step.pose);
    if (!poses.has(id)) poses.set(id, { ...step.pose, id, name: step.label });
  }
  return [...poses.values()];
};
