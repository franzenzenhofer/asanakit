import {
  DEFAULT_START_SIDE, expandStep, FormatError, withoutLines, type BodySide, type ExpandedStep, type SectionSpec,
  type SequenceSpec, type SheetSpec,
} from '../format/index.js';
import { poseFinder, type PoseFinder, type PoseSources } from './resolve.js';
import { stepProblems } from './step-problems.js';

interface Practice {
  /** What an error calls the document. */
  readonly title: string;
  readonly sections: readonly SectionSpec[];
  readonly startSide: BodySide;
}

/** Every step in practice order. One that cannot be drawn stops it, because a gap would make another practice of it. */
const expandSections = ({ title, sections, startSide }: Practice, find: PoseFinder): ExpandedStep[] => {
  const problems = stepProblems(sections, find, withoutLines);
  if (problems.length > 0) throw new FormatError(title, problems);
  return sections.flatMap(({ name, steps }) => steps.flatMap((step) => {
    const found = find(step.pose);
    // Never missing here: an unknown pose is one of the problems above.
    return found === undefined ? [] : expandStep(step, found.pose, { section: name, startSide });
  }));
};

/** Flatten a sheet into the cells it renders, in order, keeping section boundaries. */
export const expandSheet = ({ id, sections, startSide, poses }: SheetSpec, sources: PoseSources = {}): ExpandedStep[] =>
  expandSections({ title: `Sheet "${id}"`, sections, startSide }, poseFinder(poses, sources));

/** Flatten a sequence into the poses it actually renders, in practice order. It carries no poses and names no first side of its own. */
export const expandSequence = ({ id, sections }: SequenceSpec, sources: PoseSources): ExpandedStep[] =>
  expandSections({ title: `Sequence "${id}"`, sections, startSide: DEFAULT_START_SIDE }, poseFinder([], sources));
