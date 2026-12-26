/** Pictures side by side. A sheet has one style and camera for all cells, here each cell has its own. */
import { documentOf, placedAt, type Svg } from './nested-svg.js';

/** A picture that `npm run gallery` writes. */
export interface Example {
  /** The file name without its extension. */
  readonly name: string;
  readonly svg: string;
  readonly pngWidth: number;
}

export const CELL = { width: 300, height: 280 };

export const strip = (name: string, cells: readonly Svg[]): Example => {
  const width = CELL.width * cells.length;
  const placed = cells.map((cell, i) => placedAt(i * CELL.width, 0, [cell]));
  return { name, svg: documentOf({ width, height: CELL.height }, placed), pngWidth: width };
};
