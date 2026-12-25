import { sidelessSteps, type PoseFinder, type PoseSpec, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';

/** What a step can show: its pose, or in plain words why there is none. */
export type StepPose = { readonly pose: PoseSpec } | { readonly problem: string };

export const stepPose = (find: PoseFinder, id: string): StepPose => {
  const pose = find(id);
  return pose === undefined ? { problem: `This sheet names the pose "${id}" and does not carry it.` } : { pose };
};

/** One line per step that asks for a side of a pose that does not say which side it shows. */
export const sidelessLines = (sheet: SheetSpecInput, find: PoseFinder): string[] =>
  sidelessSteps(sheet.sections ?? [], find).map(({ section, step, pose }) =>
    `${section}, step ${step}: The pose "${pose}" does not say which side it shows. Tap the side of this step to switch it off, or set "Side shown" in the Info of the pose and add it to the sheet again.`);
