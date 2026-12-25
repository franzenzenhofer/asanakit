import { serializePose, type PoseSpec, type PoseSpecInput, type SheetSpecInput } from '../format/index.js';
import { poseFinder, type PoseSources } from './resolve.js';
import { uniqueId } from './unique-id.js';

/** Every pose id a step of the sheet names, once each. */
export const usedPoseIds = (sheet: SheetSpecInput): string[] =>
  [...new Set((sheet.sections ?? []).flatMap((section) => section.steps.map((step) => step.pose)))];

const embed = (sheet: SheetSpecInput, poses: readonly PoseSpecInput[]): SheetSpecInput =>
  poses.length === 0 ? sheet : { ...sheet, poses: [...(sheet.poses ?? []), ...poses] };

/**
 * The sheet with a copy of every own pose it uses, beside all poses it already carries, so it
 * can leave the device it was made on. Library poses stay a name: every reader has them.
 */
export const bundleSheet = (sheet: SheetSpecInput, sources: PoseSources): SheetSpecInput => {
  const find = poseFinder(sheet.poses, sources);
  return embed(sheet, usedPoseIds(sheet).flatMap((id) => {
    const found = find(id);
    return found?.from === 'own' ? [found.pose] : [];
  }));
};

/**
 * A sheet from outside knows nothing of the caller's own poses. Where one of them has a
 * library id, the sheet gets the library pose inline, so it keeps showing what its author saw.
 */
export const pinLibraryPoses = (sheet: SheetSpecInput, { own, library }: PoseSources): SheetSpecInput => {
  if (own === undefined) return sheet;
  const authorSaw = poseFinder(sheet.poses, library === undefined ? {} : { library });
  return embed(sheet, usedPoseIds(sheet).filter((id) => own.has(id)).flatMap((id) => {
    const found = authorSaw(id);
    return found?.from === 'library' ? [found.pose] : [];
  }));
};

/** Whether two poses say the same. How they were written down does not count. */
export const samePose = (a: PoseSpecInput, b: PoseSpecInput): boolean => serializePose(a) === serializePose(b);

/**
 * The caller's poses changed from `before` to `after`: the sheet gets a copy of every pose
 * its steps would no longer show, so it keeps showing what it showed.
 */
export const keepMeaning = (sheet: SheetSpecInput, before: PoseSources, after: PoseSources): SheetSpecInput => {
  const was = poseFinder(sheet.poses, before);
  const is = poseFinder(sheet.poses, after);
  return embed(sheet, usedPoseIds(sheet).flatMap((id) => {
    const shown = was(id);
    const now = is(id);
    const same = shown === undefined || (now !== undefined && samePose(shown.pose, now.pose));
    return same ? [] : [shown.pose];
  }));
};

/** The id under which the sheet already shows exactly this pose, if there is one. */
export const idInSheet = (sheet: SheetSpecInput, picked: PoseSpec, sources: PoseSources): string | undefined => {
  const find = poseFinder(sheet.poses, sources);
  return [picked.id, ...(sheet.poses ?? []).map((pose) => pose.id)].find((id) => {
    const found = find(id);
    return found !== undefined && samePose({ ...found.pose, id: picked.id }, picked);
  });
};

/**
 * Make a picked pose available in the sheet and say under which id a step names it. When its
 * id already means another pose there, it comes in as a copy under a free id: the steps that
 * use the id keep their pose, and the new step shows the one that was picked.
 */
export const placePose = (
  sheet: SheetSpecInput, picked: PoseSpec, sources: PoseSources,
): { readonly sheet: SheetSpecInput; readonly id: string } => {
  const present = idInSheet(sheet, picked, sources);
  if (present !== undefined) return { sheet, id: present };
  const id = uniqueId(picked.id, new Set([...(sheet.poses ?? []).map((pose) => pose.id), ...usedPoseIds(sheet)]));
  return { sheet: embed(sheet, [{ ...picked, id }]), id };
};
