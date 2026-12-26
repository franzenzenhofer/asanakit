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

/** A step with the skeleton that is drawn for it, and the room its picture asks for: the same in cells of every size. */
export interface SheetFigure {
  readonly step: ExpandedStep;
  readonly skeleton: Skeleton;
  /** Everything that must be visible, in statures. */
  readonly content: Bounds;
}

/** A figure with the words that stand around it in a cell of a certain width. */
export interface WordedFigure extends SheetFigure {
  readonly around: StepWords;
}

/** The pose as a sheet prints it: under the label of its step. */
export const printedPose = (step: ExpandedStep, look: Look): PoseSpec => {
  const { pose } = step;
  const { sanskrit, ...bare } = pose;
  return { ...bare, name: titleOf(step, look.show), ...(look.show.sanskrit && sanskrit !== undefined ? { sanskrit } : {}) };
};

/** The page has the background, so a cell has none. It says which paper it lies on, for what is laid down as paper in it. */
export const pictureOptions = (skeleton: Skeleton, { drawing }: Look, { width, height }: CellPicture): RenderOptions => {
  const { background, styleOverride } = drawing;
  const paper = background === undefined || background === 'none' ? {} : { background };
  return { ...drawing, width, height, background: 'none', styleOverride: { ...styleOverride, ...paper }, skeleton };
};

/** Without skeletons the poses are solved. */
export const measureFigures = (steps: readonly ExpandedStep[], { drawing }: Pick<Look, 'drawing'>, skeletons?: readonly Skeleton[]): SheetFigure[] => {
  const drawn = skeletons ?? steps.map(({ pose }) => solvePose(pose));
  return steps.map((step, i) => {
    const skeleton = drawn[i];
    if (skeleton === undefined) throw new Error(`${drawn.length} skeletons for ${steps.length} figures`);
    return { step, skeleton, content: measurePicture(step.pose, { ...drawing, skeleton }).content };
  });
};

export const wordFigures = (figures: readonly SheetFigure[], { show }: Look, room: WordsRoom): WordedFigure[] => {
  const words = stepWords(figures.map(({ step }) => step), show, room);
  return figures.map((figure, i) => ({ ...figure, around: words[i] as StepWords }));
};
