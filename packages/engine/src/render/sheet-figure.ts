/** The picture in one cell of a sheet: what is measured for the layout, and what is drawn. */
import type { Bounds, Skeleton } from '../core/types.js';
import type { PoseSpec } from '../format/index.js';
import type { ExpandedStep } from '../format/steps.js';
import { solvePose } from '../solve.js';
import { measurePicture, type RenderOptions } from './scene.js';

/** What the cells of a sheet have in common. */
interface Look {
  readonly show: { readonly sanskrit: boolean };
  readonly drawing: RenderOptions;
}

/** The part of a cell that belongs to the names, the figure and the cues. */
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
  /** The heights that the names and the cues of this step take. */
  readonly nameBand: number;
  readonly cueBand: number;
}

/** The pose as a sheet prints it: under the label of its step. */
export const printedPose = ({ pose, label }: ExpandedStep, { show }: Look): PoseSpec => {
  const { sanskrit, ...bare } = pose;
  return { ...bare, name: label, ...(show.sanskrit && sanskrit !== undefined ? { sanskrit } : {}) };
};

/** The page has the background, so a cell has none. */
export const pictureOptions = (skeleton: Skeleton, { drawing }: Look, { width, height }: CellPicture): RenderOptions => ({
  ...drawing,
  width,
  height,
  title: true,
  background: 'none',
  skeleton,
});

/** The figure of every step. `skeletons` has one for each of them; without it the poses are solved. */
export const measureFigures = (
  steps: readonly ExpandedStep[],
  look: Look,
  size: CellPicture,
  skeletons: readonly Skeleton[] = steps.map(({ pose }) => solvePose(pose)),
): SheetFigure[] =>
  steps.map((step, i) => {
    const skeleton = skeletons[i];
    if (skeleton === undefined) throw new Error(`${skeletons.length} skeletons for ${steps.length} figures`);
    const { content, words } = measurePicture(printedPose(step, look), pictureOptions(skeleton, look, size));
    return { step, skeleton, content, nameBand: words.titleBand, cueBand: words.captionBand };
  });
