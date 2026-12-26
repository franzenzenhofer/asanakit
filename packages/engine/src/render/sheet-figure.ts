/** The picture in one cell of a sheet: what is measured for the layout, and what is drawn. */
import type { Bounds, Skeleton } from '../core/types.js';
import type { PoseSpec } from '../format/index.js';
import type { ExpandedStep } from '../format/steps.js';
import { solvePose } from '../solve.js';
import { measurePicture, type RenderOptions } from './scene.js';
import { titleOf } from './step-names.js';
import { type StepWords, stepWords, type WordsRoom, type WordsShown } from './step-words.js';

/** What the cells of a sheet have in common. */
interface Look {
  readonly show: WordsShown;
  readonly drawing: RenderOptions;
}

export interface CellPicture {
  readonly width: number;
  readonly height: number;
}

/** A step with the skeleton that is drawn for it, and the room its picture asks for. */
export interface SheetFigure {
  readonly step: ExpandedStep;
  readonly skeleton: Skeleton;
  /** Everything that must be visible, in statures. */
  readonly content: Bounds;
  readonly around: StepWords;
}

/** What is drawn, and what the caller has prepared for it: one skeleton for every step. */
export interface SheetFigures {
  readonly steps: readonly ExpandedStep[];
  /** Without them the poses are solved. */
  readonly skeletons?: readonly Skeleton[] | undefined;
}

/** The pose as a sheet prints it: under the label of its step. */
export const printedPose = (step: ExpandedStep, look: Look): PoseSpec => {
  const { pose } = step;
  const { sanskrit, ...bare } = pose;
  return { ...bare, name: titleOf(step, look.show), ...(look.show.sanskrit && sanskrit !== undefined ? { sanskrit } : {}) };
};

/** The page has the background, so a cell has none. */
export const pictureOptions = (skeleton: Skeleton, { drawing }: Look, { width, height }: CellPicture): RenderOptions => ({
  ...drawing,
  width,
  height,
  background: 'none',
  skeleton,
});

export const measureFigures = ({ steps, skeletons = steps.map(({ pose }) => solvePose(pose)) }: SheetFigures, look: Look, room: WordsRoom): SheetFigure[] => {
  const words = stepWords(steps, look.show, room);
  return steps.map((step, i) => {
    const skeleton = skeletons[i];
    if (skeleton === undefined) throw new Error(`${skeletons.length} skeletons for ${steps.length} figures`);
    const { content } = measurePicture(step.pose, { ...look.drawing, skeleton });
    return { step, skeleton, content, around: words[i] as StepWords };
  });
};
