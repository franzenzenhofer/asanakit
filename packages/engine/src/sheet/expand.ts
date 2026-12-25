import {
  expandStep, FormatError, problemOf, usedPoseIds, withoutLines, type ExpandedStep, type Problem, type SheetSpec,
} from '../format/index.js';
import { carriedPoses, type PoseFinder } from './resolve.js';
import { stepProblems } from './step-problems.js';

/** Every pose the steps use and the sheet only names. */
const notCarried = (sheet: SheetSpec, find: PoseFinder): Problem[] =>
  usedPoseIds(sheet).filter((pose) => find(pose) === undefined).map((pose) =>
    problemOf({ code: 'pose-not-carried', pose }, { path: ['poses', sheet.poses.findIndex(({ id }) => id === pose)] }));

/**
 * Flatten a sheet into the cells it renders, in practice order, keeping section boundaries. It must carry its poses:
 * `resolveSheet` puts them in. A step that cannot be drawn stops it, because a gap would make another practice of it.
 */
export const expandSheet = (sheet: SheetSpec): ExpandedStep[] => {
  const find = carriedPoses(sheet);
  const problems = [...notCarried(sheet, find), ...stepProblems(sheet, find, withoutLines)];
  if (problems.length > 0) throw new FormatError(`Sheet "${sheet.id}"`, problems);
  return sheet.sections.flatMap(({ name, steps }) => steps.flatMap((step) => {
    const pose = find(step.pose);
    // Never missing here: it is one of the problems above.
    return pose === undefined ? [] : expandStep(step, pose, { section: name, startSide: sheet.startSide });
  }));
};
