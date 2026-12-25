import { problemOf, type Locate, type Path, type Problem, type SheetSpecInput, type StepSide } from '../format/index.js';
import type { PoseFinder } from './resolve.js';

/** The part of a section that is needed to find the poses of its steps and their sides, whether defaults are filled in or not. */
export interface NamedSteps {
  readonly name: string;
  readonly steps: readonly { readonly pose: string; readonly side?: StepSide | undefined }[];
}

/** A step that asks for a side of a pose that does not say which side it shows. */
export interface SidelessStep {
  readonly section: string;
  /** Counted from 1 inside its section, as a person counts. */
  readonly step: number;
  readonly pose: string;
  /** The way to the side in the document. */
  readonly path: Path;
}

/** Every step whose side cannot be drawn, in practice order: nobody knows which side the pose itself is. */
export const sidelessSteps = (sections: readonly NamedSteps[], find: PoseFinder): SidelessStep[] =>
  sections.flatMap(({ name, steps }, section) =>
    steps.flatMap(({ pose, side = 'none' }, step) => {
      const found = find(pose);
      if (side === 'none' || found === undefined || found.shows !== undefined) return [];
      return [{ section: name, step: step + 1, pose, path: ['sections', section, 'steps', step, 'side'] }];
    }));

/** What keeps the steps of a sheet from being drawn and shows only when their poses are known. */
export const stepProblems = ({ sections = [] }: SheetSpecInput, find: PoseFinder, locate: Locate): Problem[] =>
  sidelessSteps(sections, find).map(({ path, ...step }) => problemOf({ code: 'pose-without-side', ...step }, locate(path)));
