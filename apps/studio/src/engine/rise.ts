/** How much of its place a figure on the ground of the page fills, so that a body that lies does not leave the room of one that stands. */
import { riseOnPage, type StyledView } from './render.js';

/** In quarters of somebody who stands upright. More than all of it, such as raised arms, is drawn smaller and not higher. */
export type Rise = 1 | 2 | 3 | 4;

export const riseOf = (view: StyledView): Rise => Math.min(4, Math.max(1, Math.ceil(riseOnPage(view) * 4))) as Rise;

/** With `columns` figures in a line, every one of a line has the room of the highest, because they stand on one ground. */
export const inLines = (rises: readonly Rise[], columns: number): readonly Rise[] => rises.map((_, index) => {
  const first = index - (index % columns);
  return Math.max(...rises.slice(first, first + columns)) as Rise;
});
