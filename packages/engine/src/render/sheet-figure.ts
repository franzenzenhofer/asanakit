/** The picture in one cell of a sheet: what is measured for the layout, and what is drawn. */
import type { Bounds, Skeleton } from '../core/types.js';
import type { PoseSpec } from '../format/index.js';
import type { ExpandedStep } from '../format/steps.js';
import { solvePose } from '../solve.js';
import { measurePicture, type RenderOptions } from './scene.js';
import { NO_BREAK, SIDE_LETTER, type StepWords } from './step-words.js';

/** What the cells of a sheet have in common. */
interface Look {
  readonly show: { readonly sanskrit: boolean };
  /** With `title` or `caption` the words are part of the picture, and get smaller to stay in it. */
  readonly drawing: RenderOptions;
  readonly sideInTitle: boolean;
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
  /** The words that stand around the picture, on paper. */
  readonly around?: StepWords;
  /** The heights that the words above and below the figure take, in the picture or around it. */
  readonly nameBand: number;
  readonly wordBand: number;
}

/** What is drawn, and what the caller has prepared for it: one of each for every step. */
export interface SheetFigures {
  readonly steps: readonly ExpandedStep[];
  /** Without them the poses are solved. */
  readonly skeletons?: readonly Skeleton[] | undefined;
  readonly around?: readonly StepWords[];
}

/** Beside the name, because a letter at the edge of a cell would stand next to the number of its neighbour. */
const titleOf = ({ label, side }: ExpandedStep, { sideInTitle }: Look): string =>
  (sideInTitle && side !== 'none' ? `${label}${NO_BREAK}(${SIDE_LETTER[side]})` : label);

/** The pose as a sheet prints it: under the label of its step. */
export const printedPose = (step: ExpandedStep, look: Look): PoseSpec => {
  const { pose } = step;
  const { sanskrit, ...bare } = pose;
  return { ...bare, name: titleOf(step, look), ...(look.show.sanskrit && sanskrit !== undefined ? { sanskrit } : {}) };
};

/** The page has the background, so a cell has none. */
export const pictureOptions = (skeleton: Skeleton, { drawing }: Look, { width, height }: CellPicture): RenderOptions => ({
  ...drawing,
  width,
  height,
  background: 'none',
  skeleton,
});

export const measureFigures = (figures: SheetFigures, look: Look, size: CellPicture): SheetFigure[] => {
  const { steps, skeletons = steps.map(({ pose }) => solvePose(pose)) } = figures;
  return steps.map((step, i) => {
    const skeleton = skeletons[i];
    if (skeleton === undefined) throw new Error(`${skeletons.length} skeletons for ${steps.length} figures`);
    const { content, words } = measurePicture(printedPose(step, look), pictureOptions(skeleton, look, size));
    const around = figures.around?.[i];
    const bands = { nameBand: words.titleBand, wordBand: words.captionBand };
    return around === undefined ? { step, skeleton, content, ...bands } : { step, skeleton, content, ...bands, ...around, around };
  });
};
