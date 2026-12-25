import type { PoseSpec, SheetSpecInput } from '@asanakit/format/index.js';
import type { FoundPose } from './bundle.js';

type FindPose = (id: string) => FoundPose | undefined;

/** What a step can show: its pose, or in plain words why there is none. */
export type StepPose = { readonly pose: PoseSpec } | { readonly problem: string };

const notFound = (id: string): string => `The pose "${id}" is not in the library or in My poses.`;

/** Never throws: one bad step must not take the page down with it. */
export const stepPose = (find: FindPose, id: string): StepPose => {
  try {
    const found = find(id);
    return found === undefined ? { problem: notFound(id) } : { pose: found.pose };
  } catch {
    return { problem: `Your pose "${id}" cannot be read.` };
  }
};

/**
 * One line per step whose pose does not exist, for example because the library
 * dropped it after the sheet was saved. Pages without such a step would print
 * a practice the teacher did not write.
 */
export const missingPoses = (sheet: SheetSpecInput, find: FindPose): string[] =>
  (sheet.sections ?? []).flatMap((section) =>
    section.steps.flatMap((step, index) =>
      find(step.pose) === undefined
        ? [`${section.name}, step ${index + 1}: ${notFound(step.pose)} Remove the step to see and print the pages.`]
        : []));
