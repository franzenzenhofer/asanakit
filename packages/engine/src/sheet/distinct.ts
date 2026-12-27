import type { ExpandedStep, PoseSpec } from '../format/index.js';
import { uniqueId } from './unique-id.js';

/** Tells every picture apart: a pose, and which of its two sides. An id has no space in it. */
const pictureOf = ({ id, shows }: PoseSpec): string => (shows === undefined ? id : `${id} ${shows}`);

/** The pose as each step first shows it, once for each picture. */
const firstShown = (steps: readonly ExpandedStep[]): readonly PoseSpec[] => {
  const poses = new Map<string, PoseSpec>();
  for (const { pose, label } of steps) {
    const picture = pictureOf(pose);
    if (!poses.has(picture)) poses.set(picture, { ...pose, name: label });
  }
  return [...poses.values()];
};

/**
 * Every pose of a practice once, in the order of its first step and with the name that step gives it.
 * A practice repeats poses; a gallery of them does not. The two sides of a pose are two pictures, so each has an id of its
 * own: `lunge-left`, or with a number after it where another pose is called that.
 */
export const distinctPoses = (steps: readonly ExpandedStep[]): PoseSpec[] => {
  const poses = firstShown(steps);
  const taken = new Set(poses.filter(({ shows }) => shows === undefined).map(({ id }) => id));
  return poses.map((pose) => {
    if (pose.shows === undefined) return pose;
    const id = uniqueId(`${pose.id}-${pose.shows}`, taken);
    taken.add(id);
    return { ...pose, id };
  });
};
