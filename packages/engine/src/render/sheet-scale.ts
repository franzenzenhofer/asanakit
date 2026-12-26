/**
 * How large the figures of a sheet are drawn, and where they stand. A teacher compares neighbours, so a head, a pen
 * line and a thigh have one size on the whole sheet, and the figures of a row stand on one line, as on one floor.
 */
import type { Bounds } from '../core/types.js';
import type { Stand } from './project.js';

/** The room every cell of a row has for its figure, in mm from the top left corner of the cell. */
export interface FigureRoom {
  readonly width: number;
  /** Below the names. All cells keep the same height for them, or a long name would push its figure down. */
  readonly top: number;
  readonly bottom: number;
}

/** The largest scale, in mm for one stature, at which each of these figures has room in a cell. */
export const commonScale = (contents: readonly Bounds[], { width, top, bottom }: FigureRoom): number =>
  Math.min(
    ...contents.map(({ minX, maxX, minY, maxY }) => Math.min(width / (maxX - minX), (bottom - top) / (maxY - minY))),
  );

/** From one size to the next, as a share of the largest one: too little to be seen. */
const SCALE_STEP = 0.01;

/** The sizes below `largest`, in small steps, at which the highest of these figures still has the height `least`. */
export const smallerScales = (contents: readonly Bounds[], largest: number, least: number): number[] => {
  const tallest = Math.max(...contents.map(({ minY, maxY }) => maxY - minY));
  return Array.from({ length: 1 / SCALE_STEP - 1 }, (_, i) => largest * (1 - (i + 1) * SCALE_STEP)).filter((scale) => scale * tallest >= least);
};

/** From the highest to the lowest point of figures that stand on one floor, in statures. */
export const reachOf = (row: readonly Bounds[]): number =>
  Math.max(...row.map(({ maxY }) => maxY)) - Math.min(...row.map(({ minY }) => minY));

/**
 * Where the floor of a row lies, from the top edge of its cells: one line for all its figures, placed so that the row
 * as a whole is in the middle of its room.
 */
export const floorLine = (row: readonly Bounds[], { top, bottom }: FigureRoom, scale: number): number => {
  const highest = Math.max(...row.map(({ maxY }) => maxY)) * scale;
  const lowest = Math.min(...row.map(({ minY }) => minY)) * scale;
  return (top + bottom + highest + lowest) / 2;
};

/**
 * The floor of one figure of the row. It is the line of the row, unless the figure would leave its room there, because
 * the camera looks down on it and it reaches far below the floor. Then it moves away from the line as far as it must.
 */
export const standAt = (line: number, { minY, maxY }: Bounds, { top, bottom }: FigureRoom, scale: number): Stand => ({
  scale,
  floor: Math.max(top + maxY * scale, Math.min(bottom + minY * scale, line)),
  room: { top, bottom },
});
