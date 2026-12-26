/** What a finger means that drags a row through lists which stand below each other. In pixels of the window; it touches no page. */

export interface Span {
  readonly top: number;
  readonly bottom: number;
}

export interface RowList {
  /** Where the list begins, with its heading. */
  readonly top: number;
  /** Without the ones that are being dragged. */
  readonly rows: readonly Span[];
}

/** Both numbers are indexes. A page with one list has only the list 0. */
export interface RowPlace {
  readonly list: number;
  readonly index: number;
}

/** The place the row has afterwards: between the two rows whose middles the finger is between, in the list it is over. */
export const dropAt = (lists: readonly RowList[], y: number): RowPlace | undefined => {
  const list = Math.max(0, lists.findLastIndex(({ top }) => top <= y));
  const over = lists[list];
  return over && { list, index: over.rows.filter(({ top, bottom }) => (top + bottom) / 2 < y).length };
};

/** So near to an edge the list begins to scroll. */
const EDGE = 64;

/** At the edge itself, in pixels for each millisecond: about one row in an eighth of a second. */
const FASTEST = 0.8;

/** Below zero for up. */
export const scrollSpeed = (y: number, { top, bottom }: Span): number => {
  const beyond = Math.max(0, y - (bottom - EDGE)) - Math.max(0, top + EDGE - y);
  return Math.max(-1, Math.min(1, beyond / EDGE)) * FASTEST;
};
