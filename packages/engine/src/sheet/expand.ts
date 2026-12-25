import {
  expandStep, FormatError, problemOf, type ExpandedStep, type PoseSpec, type SectionSpec, type SequenceSpec, type SheetSpec,
} from '../format/index.js';
import { missingPoses, poseFinder, type PoseFinder, type PoseSources } from './resolve.js';

/** Every step in practice order. One unknown pose stops it, because a gap would make another practice of it. */
const expandSections = (title: string, sections: readonly SectionSpec[], find: PoseFinder): ExpandedStep[] => {
  const poseOf = (id: string): PoseSpec => {
    const found = find(id);
    if (found === undefined) throw new FormatError(title, missingPoses(sections, find).map((missing) => problemOf({ code: 'unknown-pose', ...missing }, { path: [] })));
    return found.pose;
  };
  return sections.flatMap(({ name, steps }) => steps.flatMap((step) => expandStep(step, poseOf(step.pose), name)));
};

/** Flatten a sheet into the cells it renders, in order, keeping section boundaries. */
export const expandSheet = (sheet: SheetSpec, sources: PoseSources = {}): ExpandedStep[] =>
  expandSections(`Sheet "${sheet.id}"`, sheet.sections, poseFinder(sheet.poses, sources));

/** Flatten a sequence into the poses it actually renders, in practice order. It carries no poses of its own. */
export const expandSequence = (sequence: SequenceSpec, sources: PoseSources): ExpandedStep[] =>
  expandSections(`Sequence "${sequence.id}"`, sequence.sections, poseFinder([], sources));
