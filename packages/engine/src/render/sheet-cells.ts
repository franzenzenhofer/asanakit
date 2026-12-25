/**
 * Which cell stands where on which page, and how large all figures are drawn. Every sheet goes through here, whether
 * it is made for paper or is one large picture: `sheet-layout.ts` says what the two differ in. Pure math, nothing is
 * drawn. The scale belongs to the sheet and not to a page, so pages can be drawn one by one.
 */
import type { Skeleton } from '../core/types.js';
import type { SheetSpec } from '../format/sheet.js';
import type { ExpandedStep } from '../format/steps.js';
import type { Stand } from './project.js';
import type { RenderOptions } from './scene.js';
import { type CellPicture, measureFigures, type SheetFigure } from './sheet-figure.js';
import { commonScale, type FigureRoom, floorLine, standAt } from './sheet-scale.js';

export interface PlacedPose {
  readonly kind: 'pose';
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly step: ExpandedStep;
  /** 1-based position across the whole sheet. */
  readonly index: number;
  /** The figure that is drawn, and that the scale of the sheet was measured on. */
  readonly skeleton: Skeleton;
  /** Size and place of the figure in this cell. The scale, for one stature, is the same on the whole sheet. */
  readonly stand: Stand;
}

export interface PlacedSection {
  readonly kind: 'section';
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly name: string;
}

export type PlacedCell = PlacedPose | PlacedSection;

export interface SheetPageLayout {
  /** 1-based page number. */
  readonly page: number;
  readonly cells: readonly PlacedCell[];
}

/** A sheet that is ready to be drawn. All lengths are in the unit of its pages. */
export interface PagedLayout {
  readonly size: { readonly width: number; readonly height: number; readonly unit: 'mm' | 'px' };
  /** The length of one millimetre of print: the words around the cells have their sizes in millimetres. */
  readonly print: number;
  /** Free on every side of the page. */
  readonly margin: number;
  /** How far the heading stands inside the margin, from the left and from the top. */
  readonly headerInset: number;
  /** At the bottom of every page. Without it the pages have no footer. */
  readonly footerBand: number;
  /** At the bottom of every cell, for the breath, the count and the side. */
  readonly captionBand: number;
  /** What is printed, and how the figures are drawn. */
  readonly look: {
    readonly heading?: string;
    readonly description?: string;
    readonly footer?: string;
    readonly show: Pick<SheetSpec['print']['show'], 'sanskrit' | 'breath' | 'numbers'>;
    readonly drawing: RenderOptions;
  };
  readonly pages: readonly SheetPageLayout[];
}

/** The measures of a sheet, before anything has its place. */
export interface SheetFrame extends Omit<PagedLayout, 'look' | 'pages'> {
  readonly columns: number;
  readonly cellWidth: number;
  readonly cellHeight: number;
  /** Between two cells. */
  readonly gutter: number;
  /** Above the cells of page 1. */
  readonly headerBand: number;
  /** No cell reaches below this height. */
  readonly limit: number;
}

const SECTION_BAND = 8;

/** What a section title needs above its first row of cells, in mm of print. */
export const SECTION_ROOM = 12;

/** From the top of a section title to the cells below it, in mm of print. */
const SECTION_STEP = 10;

/** Figures that stand side by side. A row with a title opens a section. */
interface Row {
  readonly title?: string;
  /** The position of its first figure on the sheet. */
  readonly index: number;
  readonly figures: SheetFigure[];
}

interface PlacedRow extends Row {
  /** The top of its title, or of its cells if it has none. */
  readonly y: number;
}

const rowsOf = (figures: readonly SheetFigure[], columns: number): Row[] => {
  const rows: Row[] = [];
  let section = '';
  for (const [i, figure] of figures.entries()) {
    const title = figure.step.section;
    const opensSection = title !== '' && title !== section;
    const row = rows.at(-1);
    if (opensSection) {
      section = title;
      rows.push({ title, index: i + 1, figures: [figure] });
    } else if (row === undefined || row.figures.length === columns) {
      rows.push({ index: i + 1, figures: [figure] });
    } else {
      row.figures.push(figure);
    }
  }
  return rows;
};

/** A title goes to the next page together with its first row, or it would stand alone at the bottom. */
const breakPages = (rows: readonly Row[], frame: SheetFrame): PlacedRow[][] => {
  const { margin, headerBand, cellHeight, gutter, limit, print } = frame;
  let page: PlacedRow[] = [];
  const pages = [page];
  let y = margin + headerBand;
  for (const row of rows) {
    const needed = (row.title === undefined ? 0 : SECTION_ROOM * print) + cellHeight;
    // An empty page already has all the room there is; leaving it would print it blank.
    if (page.length > 0 && y + needed > limit) {
      page = [];
      pages.push(page);
      y = margin;
    }
    page.push({ ...row, y });
    y += row.title === undefined ? 0 : SECTION_STEP * print;
    y += cellHeight + gutter;
  }
  return pages;
};

/** What all figures of a sheet share. */
interface FigureScale {
  readonly room: FigureRoom;
  readonly scale: number;
}

const scaleOf = (figures: readonly SheetFigure[], { width, height }: CellPicture): FigureScale => {
  const room = {
    width,
    top: Math.max(...figures.map(({ nameBand }) => nameBand)),
    bottom: height - Math.max(...figures.map(({ cueBand }) => cueBand)),
  };
  return { room, scale: commonScale(figures.map(({ content }) => content), room) };
};

const sectionOf = (name: string, y: number, { size, margin, print }: SheetFrame): PlacedSection => ({
  kind: 'section',
  x: margin,
  y,
  width: size.width - 2 * margin,
  height: SECTION_BAND * print,
  name,
});

const placeRow = ({ title, index, figures, y }: PlacedRow, frame: SheetFrame, { room, scale }: FigureScale): PlacedCell[] => {
  const { margin, cellWidth, cellHeight, gutter, print } = frame;
  const line = floorLine(figures.map(({ content }) => content), room, scale);
  const cells = figures.map(({ step, skeleton, content }, col): PlacedPose => ({
    kind: 'pose',
    x: margin + col * (cellWidth + gutter),
    y: title === undefined ? y : y + SECTION_STEP * print,
    width: cellWidth,
    height: cellHeight,
    step,
    index: index + col,
    skeleton,
    stand: standAt(line, content, room, scale),
  }));
  return title === undefined ? cells : [sectionOf(title, y, frame), ...cells];
};

/** Lay the steps out in rows and pages. `skeletons` are the figures to draw, one for each step. */
export const layoutPages = (
  steps: readonly ExpandedStep[],
  frame: SheetFrame,
  look: PagedLayout['look'],
  skeletons?: readonly Skeleton[],
): PagedLayout => {
  const { size, print, margin, headerInset, footerBand, captionBand } = frame;
  const picture = { width: frame.cellWidth, height: frame.cellHeight - captionBand };
  const figures = measureFigures(steps, look, picture, skeletons);
  const shared = scaleOf(figures, picture);
  const pages = breakPages(rowsOf(figures, frame.columns), frame).map((rows, i) => ({
    page: i + 1,
    cells: rows.flatMap((row) => placeRow(row, frame, shared)),
  }));
  return { size, print, margin, headerInset, footerBand, captionBand, look, pages };
};
