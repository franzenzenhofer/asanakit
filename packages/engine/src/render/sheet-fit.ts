/** How many figures stand in a row when a sheet says how many pages it may fill. */
import { MAX_COLUMNS, type Problem, problemOf } from '../format/index.js';
import type { PagedLayout, PlacedPose } from './sheet-cells.js';

/** One way to lay a sheet out. */
interface Try {
  readonly columns: number;
  readonly layout: PagedLayout;
}

export interface FittedLayout extends Try {
  readonly problems: readonly Problem[];
}

const cellsOf = ({ layout }: Try): PlacedPose[] => layout.pages.flatMap(({ cells }) => cells.filter((cell) => cell.kind === 'pose'));

/** The scale is one for the whole sheet. */
const figureSize = (one: Try): number => cellsOf(one)[0]?.stand.scale ?? 0;

const hasTornWord = (one: Try): boolean => cellsOf(one).some(({ names, words }) => [...names, ...words].some(({ block }) => block.torn));

/** Two sizes that differ by less than this share are the same: machines may differ in the last digit. */
const SAME_SIZE = 1e-6;

/** Whole words first, then the largest figures, because a page is read from the mat, then the fewest figures in a row. */
const bestOf = (tries: readonly Try[]): Try => {
  const whole = tries.filter((one) => !hasTornWord(one));
  const readable = whole.length > 0 ? whole : tries;
  const largest = Math.max(...readable.map(figureSize));
  return readable.find((one) => figureSize(one) >= largest * (1 - SAME_SIZE)) as Try;
};

/** The sheet with every number of figures in a row. Each is drawn as large as `pages` pages allow. */
type InRowsOf = (columns: number, pages: number) => PagedLayout;

const triesFor = (inRowsOf: InRowsOf, pages: number): Try[] =>
  Array.from({ length: MAX_COLUMNS }, (_, i) => ({ columns: i + 1, layout: inRowsOf(i + 1, pages) }));

const fitting = (tries: readonly Try[], pages: number): Try[] => tries.filter(({ layout }) => layout.pages.length <= pages);

/**
 * The best layout with at most `pages` pages. A sheet that needs more gets the fewest pages it can have, and a problem that
 * says so: nothing is left out, and no word is smaller than it is with a given count, to reach the number.
 */
export const fitPages = (inRowsOf: InRowsOf, pages: number): FittedLayout => {
  const tries = triesFor(inRowsOf, pages);
  const found = fitting(tries, pages);
  if (found.length > 0) return { ...bestOf(found), problems: [] };
  const needed = Math.min(...tries.map(({ layout }) => layout.pages.length));
  const best = bestOf(fitting(triesFor(inRowsOf, needed), needed));
  const { columns } = best;
  return { ...best, problems: [problemOf({ code: 'too-many-pages', wanted: pages, needed, columns }, { path: ['print', 'columns'] })] };
};
