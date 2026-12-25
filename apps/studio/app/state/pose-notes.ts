import { carriedPoses, idInSheet, parsePose, usedPoseIds, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import type { SavedPose } from './collection.js';

/** An own pose whose text cannot be read is certainly not a pose in the sheet. */
const carriesOwn = (sheet: SheetSpecInput, saved: SavedPose): boolean => {
  try {
    return idInSheet(sheet, parsePose(saved.yaml, saved.id)) !== undefined;
  } catch {
    return false;
  }
};

/** What the teacher should know when one id stands for different poses. */
export const poseNotes = (sheet: SheetSpecInput, ownPoses: readonly SavedPose[]): string[] => {
  const find = carriedPoses(sheet);
  return usedPoseIds(sheet).flatMap((id) => {
    const pose = find(id);
    const own = ownPoses.find((saved) => saved.id === id);
    return pose === undefined || own === undefined || carriesOwn(sheet, own)
      ? [] : [`This sheet has its own copy of "${pose.name}". "${own.name}" in My poses is different. To use that one, add it to the sheet.`];
  });
};
