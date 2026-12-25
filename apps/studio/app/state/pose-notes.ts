import {
  completeSheet, idInSheet, parsePose, poseFinder, samePose, usedPoseIds, type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import type { SavedPose } from './collection.js';
import { poseSources } from './pose-sources.js';

/** An own pose whose text cannot be read is certainly not a pose in the sheet. */
const carriesOwn = (sheet: SheetSpecInput, saved: SavedPose): boolean => {
  try {
    return idInSheet(sheet, parsePose(saved.yaml, saved.id), {}) !== undefined;
  } catch {
    return false;
  }
};

/** What the teacher should know when one id stands for different poses. */
export const poseNotes = (sheet: SheetSpecInput, ownPoses: readonly SavedPose[]): string[] => {
  const carried = completeSheet(sheet).poses;
  const find = poseFinder(sheet.poses, poseSources(ownPoses));
  return usedPoseIds(sheet).flatMap((id) => {
    const found = find(id);
    if (found?.from !== 'inline') return [];
    const { pose } = found;
    const twins = carried.filter((p) => p.id === id);
    const own = ownPoses.find((p) => p.id === id);
    return [
      ...(twins.every((twin) => samePose(twin, pose))
        ? [] : [`This sheet carries different poses under the id "${id}". It shows the last one, "${pose.name}".`]),
      ...(own === undefined || carriesOwn(sheet, own)
        ? [] : [`This sheet has its own copy of "${pose.name}". "${own.name}" in My poses is different. To use that one, add it to the sheet.`]),
    ];
  });
};
