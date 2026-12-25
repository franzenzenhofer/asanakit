/** The picture in one cell of a sheet: what is measured for the layout, and what is drawn. */
import type { Bounds, Skeleton } from '../core/types.js';
import type { PoseSpec } from '../format/index.js';
import type { SheetSpec } from '../format/sheet.js';
import type { ExpandedStep } from '../format/steps.js';
import { solvePose } from '../solve.js';
import { measurePicture, type RenderOptions } from './scene.js';

/** The key one figure is solved under: the two sides of a pose solve differently. */
export const skeletonKey = ({ id, shows }: PoseSpec): string => (shows === undefined ? id : `${id}|${shows}`);

/** The part of a cell that belongs to the names and the figure, in mm. */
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
  /** The height the names of this step take, in mm. */
  readonly nameBand: number;
}

/** The pose as a sheet prints it: under the label of its step, and without cues. */
export const printedPose = ({ pose, label }: ExpandedStep, { show }: SheetSpec): PoseSpec => {
  const { sanskrit, ...bare } = pose;
  return { ...bare, name: label, cues: [], ...(show.sanskrit && sanskrit !== undefined ? { sanskrit } : {}) };
};

export const pictureOptions = (skeleton: Skeleton, sheet: SheetSpec, size: CellPicture): RenderOptions => ({
  ...size,
  style: sheet.style,
  title: true,
  background: 'none',
  skeleton,
});

const measureFigure = (step: ExpandedStep, skeleton: Skeleton, sheet: SheetSpec, size: CellPicture): SheetFigure => {
  const { content, words } = measurePicture(printedPose(step, sheet), pictureOptions(skeleton, sheet, size));
  return { step, skeleton, content, nameBand: words.titleBand };
};

/** The figure of every step. A skeleton that is handed in for a pose is taken; any other pose is solved once. */
export const measureFigures = (
  steps: readonly ExpandedStep[],
  sheet: SheetSpec,
  size: CellPicture,
  given: ReadonlyMap<string, Skeleton> = new Map(),
): SheetFigure[] => {
  const known = new Map(given);
  return steps.map((step) => {
    const key = skeletonKey(step.pose);
    const skeleton = known.get(key) ?? solvePose(step.pose);
    known.set(key, skeleton);
    return measureFigure(step, skeleton, sheet, size);
  });
};
