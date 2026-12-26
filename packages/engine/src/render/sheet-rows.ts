/** Which figures stand in one row, how high each row is, and on which page it comes. Pure math, nothing is drawn. */
import { type Band, sectionBand } from './sheet-bands.js';
import type { WordedFigure } from './sheet-figure.js';
import { reachOf } from './sheet-scale.js';

/** A section with the number of its figures: a step with both sides has two. */
export interface SheetSection {
  readonly name: string;
  readonly repeat: number;
  readonly figures: number;
}

/** The measures that decide which row comes where. All lengths are in the unit of the page. */
export interface RowFrame {
  readonly size: { readonly width: number };
  readonly margin: number;
  /** The length of one millimetre of print. */
  readonly print: number;
  readonly columns: number;
  /** For cells that are all of one height. Without it a row is as high as its figures and its words need. */
  readonly cellHeight?: number;
  /** The greatest height for a figure alone. It is less where a page has no room for it. */
  readonly figureHeight: number;
  /** Between two cells of a row. */
  readonly gutter: number;
  /** Between two rows. */
  readonly rowGap: number;
  /** Above the cells of page 1. */
  readonly headerHeight: number;
  /** No cell reaches below this height. */
  readonly limit: number;
}

/** Figures that stand side by side. A row with a title opens a section, and has no figures when the section has no steps. */
interface Row {
  readonly title?: SheetSection;
  /** The position of its first figure on the sheet. */
  readonly index: number;
  readonly figures: WordedFigure[];
}

/** A row with the heights around its figures, in the unit of the page. */
export interface MeasuredRow extends Row {
  /** Of the title and the gap below it. */
  readonly titleHeight: number;
  /** Of the words above and below the figures, the same in all cells of the row. */
  readonly nameBand: number;
  readonly wordBand: number;
}

/** A row of a sheet whose scale is known. */
export interface SizedRow extends MeasuredRow {
  readonly figureHeight: number;
}

export interface PlacedRow extends SizedRow {
  /** The top of its title, or of its cells if it has none. */
  readonly y: number;
}

/** Between the line under a section title and the cells, in mm of print. */
const TITLE_GAP = 2;

/** A title takes this share of a page at most. */
export const TITLE_SHARE = 0.12;

const hasTitle = ({ name, repeat }: SheetSection): boolean => name !== '' || repeat > 1;

const rowsOf = (sections: readonly SheetSection[], figures: readonly WordedFigure[], columns: number): Row[] => {
  const rows: Row[] = [];
  let index = 0;
  for (const section of sections) {
    if (section.figures === 0 && hasTitle(section)) rows.push({ title: section, index: index + 1, figures: [] });
    for (const [i, figure] of figures.slice(index, index + section.figures).entries()) {
      const row = rows.at(-1);
      index += 1;
      if (i === 0 && hasTitle(section)) rows.push({ title: section, index, figures: [figure] });
      else if (row === undefined || row.figures.length === columns) rows.push({ index, figures: [figure] });
      else row.figures.push(figure);
    }
  }
  return rows;
};

/** The title of a section at this height of a page. */
export const titleBand = ({ name, repeat }: SheetSection, y: number, { size, margin, print, limit }: RowFrame): Band =>
  sectionBand(name, repeat, { x: margin, y, width: size.width - 2 * margin, maxHeight: (limit - margin) * TITLE_SHARE, print });

const highest = (figures: readonly WordedFigure[], band: 'nameBand' | 'wordBand'): number =>
  Math.max(0, ...figures.map(({ around }) => around[band]));

/** The rows of a sheet. Cells of a fixed height leave the same room for words everywhere, so all figures have the same. */
export const measureRows = (sections: readonly SheetSection[], figures: readonly WordedFigure[], frame: RowFrame): MeasuredRow[] =>
  rowsOf(sections, figures, frame.columns).map((row) => {
    const alike = frame.cellHeight === undefined ? row.figures : figures;
    return {
      ...row,
      titleHeight: row.title === undefined ? 0 : titleBand(row.title, 0, frame).height + TITLE_GAP * frame.print,
      nameBand: highest(alike, 'nameBand'),
      wordBand: highest(alike, 'wordBand'),
    };
  });

/** The greatest height a figure of the sheet can have. Each row must find room on a page, the first one below the header. */
export const figureHeightOf = (rows: readonly MeasuredRow[], { cellHeight, figureHeight, margin, headerHeight, limit }: RowFrame): number =>
  Math.min(...rows.filter(({ figures }) => figures.length > 0).map(({ titleHeight, nameBand, wordBand }, i) => {
    if (cellHeight !== undefined) return cellHeight - wordBand - nameBand;
    const page = limit - margin - (i === 0 ? headerHeight : 0);
    return Math.min(figureHeight, page - titleHeight - nameBand - wordBand);
  }));

/**
 * Rows as high as the figures in them need at the scale of the sheet: a row of lying figures is lower than one with somebody
 * standing in it. Cells of a fixed height have the greatest height everywhere.
 */
export const sizeRows = (rows: readonly MeasuredRow[], mostHeight: number, scale: number, { cellHeight }: RowFrame): SizedRow[] =>
  rows.map((row) => {
    if (row.figures.length === 0) return { ...row, figureHeight: 0 };
    const needed = reachOf(row.figures.map(({ content }) => content)) * scale;
    return { ...row, figureHeight: cellHeight === undefined ? Math.min(needed, mostHeight) : mostHeight };
  });

/** A row is never torn: the words of a step stay with its figure, and a title with the first row of its section. */
export const breakPages = (rows: readonly SizedRow[], frame: RowFrame): PlacedRow[][] => {
  const { margin, headerHeight, rowGap, limit } = frame;
  let page: PlacedRow[] = [];
  const pages = [page];
  let y = margin + headerHeight;
  for (const row of rows) {
    const height = row.titleHeight + row.nameBand + row.figureHeight + row.wordBand;
    // An empty page already has all the room there is; leaving it would print it blank.
    if (page.length > 0 && y + height > limit) {
      page = [];
      pages.push(page);
      y = margin;
    }
    page.push({ ...row, y });
    y += height + rowGap;
  }
  return pages;
};
