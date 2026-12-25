import { missingPoses, sidelessSteps, type PoseFinder, type PoseSpec, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';

/** What a step can show: its pose, or in plain words why there is none. */
export type StepPose = { readonly pose: PoseSpec } | { readonly problem: string };

const notFound = (id: string): string => `The pose "${id}" is not in the library or in My poses.`;

/** Never throws: one bad step must not take the page down with it. */
export const stepPose = (find: PoseFinder, id: string): StepPose => {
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
export const missingPoseLines = (sheet: SheetSpecInput, find: PoseFinder): string[] =>
  missingPoses(sheet.sections ?? [], find).map(({ section, step, pose }) =>
    `${section}, step ${step}: ${notFound(pose)} Remove the step to see and print the pages.`);

/** One line per step that asks for a side of a pose that does not say which side it shows. */
export const sidelessLines = (sheet: SheetSpecInput, find: PoseFinder): string[] =>
  sidelessSteps(sheet.sections ?? [], find).map(({ section, step, pose }) =>
    `${section}, step ${step}: The pose "${pose}" does not say which side it shows. Set "Side shown" in the Info of the pose, or tap the side of this step to switch it off.`);
