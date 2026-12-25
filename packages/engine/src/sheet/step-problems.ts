import { parseSheet, placesIn, problemOf, FormatError, type Locate, type Path, type Problem, type SheetSpec } from '../format/index.js';
import { missingPoses, poseFinder, type MissingPose, type NamedSteps, type PoseFinder, type PoseSources } from './resolve.js';

/** A step that asks for a side of a pose that does not say which side it shows. */
export interface SidelessStep extends MissingPose {
  /** The way to the side in the document. */
  readonly path: Path;
}

/** Every step whose side cannot be drawn, in practice order: nobody knows which side the pose itself is. */
export const sidelessSteps = (sections: readonly NamedSteps[], find: PoseFinder): SidelessStep[] =>
  sections.flatMap(({ name, steps }, section) =>
    steps.flatMap(({ pose, side = 'none' }, step) => {
      const found = find(pose);
      if (side === 'none' || found === undefined || found.pose.shows !== undefined) return [];
      return [{ section: name, step: step + 1, pose, path: ['sections', section, 'steps', step, 'side'] }];
    }));

/** What keeps the steps from being drawn, and shows only when their poses are known. */
export const stepProblems = (sections: readonly NamedSteps[], find: PoseFinder, locate: Locate): Problem[] => [
  ...missingPoses(sections, find).map((missing) => problemOf({ code: 'unknown-pose', ...missing }, { path: [] })),
  ...sidelessSteps(sections, find).map(({ path, ...step }) => problemOf({ code: 'pose-without-side', ...step }, locate(path))),
];

/** A sheet from a text, whose steps can all be drawn with these poses. What keeps one from it is said with its line. */
export const readSheet = (text: string, name: string, sources: PoseSources): SheetSpec => {
  const sheet = parseSheet(text, name);
  const problems = stepProblems(sheet.sections, poseFinder(sheet.poses, sources), placesIn(text));
  if (problems.length > 0) throw new FormatError(name, problems);
  return sheet;
};
