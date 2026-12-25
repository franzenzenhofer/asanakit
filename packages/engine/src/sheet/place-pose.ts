import type { PoseSpec, SheetSpecInput } from '../format/index.js';
import { carriedPoses } from './resolve.js';
import { samePose } from './same-pose.js';
import { uniqueId } from './unique-id.js';

/** The id under which the sheet carries exactly this pose, if there is one. What it only names is not looked into. */
export const idInSheet = (sheet: SheetSpecInput, picked: PoseSpec): string | undefined => {
  const find = carriedPoses(sheet);
  return [picked.id, ...(sheet.poses ?? []).map(({ id }) => id)].find((id) => {
    const pose = find(id);
    return pose !== undefined && samePose({ ...pose, id: picked.id }, picked);
  });
};

/**
 * Put a copy of a picked pose into the sheet and say under which id a step names it. When its id already means another
 * pose there, the copy comes in under a free id: the steps that use the id keep their pose, and the new step shows the
 * one that was picked.
 */
export const placePose = (sheet: SheetSpecInput, picked: PoseSpec): { readonly sheet: SheetSpecInput; readonly id: string } => {
  const present = idInSheet(sheet, picked);
  if (present !== undefined) return { sheet, id: present };
  const { poses = [] } = sheet;
  const id = uniqueId(picked.id, new Set(poses.map((pose) => pose.id)));
  return { sheet: { ...sheet, poses: [...poses, { ...picked, id }] }, id };
};
