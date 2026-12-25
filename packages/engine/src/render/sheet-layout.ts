/** The two kinds of sheet, and the measures they differ in: pages of paper, and one page as large as its cells need. */
import type { Skeleton } from '../core/types.js';
import type { PoseSpec } from '../format/index.js';
import type { SheetSpec } from '../format/sheet.js';
import type { ExpandedStep } from '../format/steps.js';
import { expandSheet, type PoseSources } from '../sheet/index.js';
import { paperFor, type PaperSpec } from './paper.js';
import type { RenderOptions } from './scene.js';
import { layoutPages, type PagedLayout, SECTION_ROOM, type SheetFrame } from './sheet-cells.js';

/** All lengths in mm. */
const MARGIN = 10;
const GUTTER = 4;
const HEADER_BAND = 16;
const FOOTER_BAND = 8;
const CELL_RATIO = 1.32;
const CAPTION_BAND = 5;

export interface SheetLayout extends PagedLayout {
  readonly sheet: SheetSpec;
  readonly paper: PaperSpec;
}

/** The measures of a sheet on paper: the width of the page decides how large a cell is. 1 unit is 1 mm. */
const paperFrame = (sheet: SheetSpec, paper: PaperSpec, steps: readonly ExpandedStep[]): SheetFrame => {
  const { columns, show } = sheet;
  const cellWidth = (paper.widthMm - 2 * MARGIN - (columns - 1) * GUTTER) / columns;
  const captionBand = show.breath || show.sanskrit ? CAPTION_BAND : 0;
  const limit = paper.heightMm - MARGIN - FOOTER_BAND;
  // A cell must stand on every page, under a section title as well. Page 1 decides: its header takes more room than a
  // section title does on the pages after it.
  const opensWithTitle = steps[0] !== undefined && steps[0].section !== '';
  const tallest = limit - (MARGIN + HEADER_BAND) - (opensWithTitle ? SECTION_ROOM : 0);
  return {
    size: { width: paper.widthMm, height: paper.heightMm, unit: 'mm' },
    print: 1,
    margin: MARGIN,
    headerInset: 0,
    headerBand: HEADER_BAND,
    footerBand: FOOTER_BAND,
    captionBand,
    columns,
    cellWidth,
    cellHeight: Math.min(cellWidth * CELL_RATIO + captionBand, tallest),
    gutter: GUTTER,
    limit,
  };
};

/**
 * Lay a sheet out on its paper, on as many pages as it needs. `skeletons` are drawn instead of solving the figures, one
 * for each step of `expandSheet`, in its order.
 */
export const layoutSheet = (sheet: SheetSpec, sources: PoseSources = {}, skeletons?: readonly Skeleton[]): SheetLayout => {
  const steps = expandSheet(sheet, sources);
  const paper = paperFor(sheet);
  const { name, header, description, footer, show, style } = sheet;
  const look = {
    heading: header ?? name,
    ...(description === undefined ? {} : { description }),
    ...(footer === undefined ? {} : { footer }),
    show,
    drawing: { style },
  };
  return { ...layoutPages(steps, paperFrame(sheet, paper, steps), look, skeletons), sheet, paper };
};

export interface GridOptions {
  readonly columns: number;
  readonly cellWidth: number;
  readonly cellHeight: number;
  /** Printed above the cells. */
  readonly heading?: string;
  /** Print the position of every pose in its cell. */
  readonly numbered?: boolean;
  /** How the figure of every cell is drawn. The background is the one of the page. */
  readonly drawing?: Pick<RenderOptions, 'style' | 'styleOverride' | 'camera' | 'muscles' | 'caption' | 'background'>;
}

/** A cell of a sheet on A4 with four columns, in mm: the words of a grid are as large in their cells as they are there. */
const PRINTED_CELL = { width: 44.5, height: 63.74 };

/** In mm of print. A grid has no margin, so its heading would touch the edge. */
const GRID_HEADER_INSET = 3;

/** The measures of a grid: the cells decide how large the page is. 1 unit is 1 pixel. */
const gridFrame = (count: number, { columns, cellWidth, cellHeight, heading }: GridOptions): SheetFrame => {
  const print = Math.min(cellWidth / PRINTED_CELL.width, cellHeight / PRINTED_CELL.height);
  // Whole pixels, or a PNG would end in half a row.
  const headerBand = heading === undefined ? 0 : Math.ceil(HEADER_BAND * print);
  const rows = Math.max(Math.ceil(count / columns), 1);
  return {
    size: { width: columns * cellWidth, height: rows * cellHeight + headerBand, unit: 'px' },
    print,
    margin: 0,
    headerInset: GRID_HEADER_INSET * print,
    headerBand,
    footerBand: 0,
    captionBand: 0,
    columns,
    cellWidth,
    cellHeight,
    gutter: 0,
    limit: Infinity,
  };
};

const stepOf = (pose: PoseSpec): ExpandedStep => ({ pose, label: pose.name, section: '', count: 1, side: 'none' });

/**
 * Lay poses out in rows on one page that is as large as they need: a contact sheet. `skeletons` are drawn instead of
 * solving the figures, one for each pose, in the same order.
 */
export const layoutGrid = (poses: readonly PoseSpec[], options: GridOptions, skeletons?: readonly Skeleton[]): PagedLayout => {
  const { heading, numbered = false, drawing = {} } = options;
  const look = {
    ...(heading === undefined ? {} : { heading }),
    show: { sanskrit: true, breath: false, numbers: numbered },
    drawing,
  };
  return layoutPages(poses.map(stepOf), gridFrame(poses.length, options), look, skeletons);
};
