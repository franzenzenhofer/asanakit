/** The two kinds of sheet, and the measures they differ in: pages of paper, and one page as large as its cells need. */
import type { Skeleton } from '../core/types.js';
import type { PoseSpec } from '../format/index.js';
import type { SheetSpec } from '../format/sheet.js';
import { type ExpandedStep, figuresOf } from '../format/steps.js';
import { expandSheet } from '../sheet/index.js';
import { paperFor, type PaperSpec } from './paper.js';
import type { RenderOptions } from './scene.js';
import { footerWords, headerBand } from './sheet-bands.js';
import { layoutPages, type PagedLayout, type SheetFrame } from './sheet-cells.js';
import { type SheetSection, TITLE_SHARE } from './sheet-rows.js';
import { depthOf } from './sheet-text.js';
import { stepWords, type WordsRoom } from './step-words.js';

/** All lengths in mm. */
const MARGIN = 10;
const GUTTER = 4;
const FOOTER_BAND = 8;

/** The baseline of the last line of a footer, from the bottom of the page. */
const FOOTER_BASELINE = MARGIN / 2;

/** The height of a figure, in widths of its cell. */
const FIGURE_RATIO = 1.05;

/** However long the words are, a figure keeps this height. */
const LEAST_FIGURE = 18;

/** Shares of a page that its words never pass, so there is always room for a figure and the words below it. */
const MAX_HEADER = 0.3;
const MAX_FOOTER = 0.1;
const MAX_NAMES = 0.2;

export interface SheetLayout extends PagedLayout {
  readonly sheet: SheetSpec;
  readonly paper: PaperSpec;
}

/** The measures of a sheet on paper: the width of the page decides how large a figure is. 1 unit is 1 mm. */
const paperFrame = ({ name, description = '', footer = '', print: { columns, show, style } }: SheetSpec, paper: PaperSpec): SheetFrame => {
  const { widthMm, heightMm } = paper;
  const inside = heightMm - 2 * MARGIN;
  const across = { x: MARGIN, width: widthMm - 2 * MARGIN, print: 1 };
  const below = footerWords(footer, { ...across, y: heightMm - FOOTER_BASELINE, maxHeight: inside * MAX_FOOTER });
  const footerBand = FOOTER_BAND + depthOf(below.block);
  const above = headerBand(name, description, { ...across, y: MARGIN, maxHeight: inside * MAX_HEADER });
  const cellWidth = (across.width - (columns - 1) * GUTTER) / columns;
  return {
    size: { width: widthMm, height: heightMm, unit: 'mm' },
    print: 1,
    margin: MARGIN,
    header: above.texts,
    headerHeight: above.height,
    footer: footer === '' ? [] : [below],
    footerBand,
    look: { show, drawing: { style }, sideInTitle: false },
    columns,
    cellWidth,
    figureHeight: cellWidth * FIGURE_RATIO,
    gutter: GUTTER,
    limit: heightMm - MARGIN - footerBand,
  };
};

/** What a page leaves for the words of a step, also below the header and a section title. */
const wordsRoom = ({ cellWidth, limit, margin, headerHeight }: SheetFrame): WordsRoom => {
  const page = limit - margin;
  const maxNames = page * MAX_NAMES;
  return { width: cellWidth, maxNames, maxWords: page * (1 - TITLE_SHARE) - headerHeight - maxNames - LEAST_FIGURE };
};

const sectionsOf = ({ sections }: SheetSpec): SheetSection[] =>
  sections.map(({ name, repeat, steps }) => ({ name, repeat, figures: steps.reduce((sum, step) => sum + figuresOf(step), 0) }));

/**
 * Lay a sheet, which must carry its poses, out on its paper, on as many pages as it needs. `skeletons` are drawn instead of solving the figures, one
 * for each step of `expandSheet`, in its order.
 */
export const layoutSheet = (sheet: SheetSpec, skeletons?: readonly Skeleton[]): SheetLayout => {
  const steps = expandSheet(sheet);
  const paper = paperFor(sheet.print);
  const frame = paperFrame(sheet, paper);
  const room = wordsRoom(frame);
  const around = steps.map((step) => stepWords(step, sheet.print.show, room));
  return { ...layoutPages(sectionsOf(sheet), { steps, skeletons, around }, frame), sheet, paper };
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
const gridFrame = (count: number, options: GridOptions): SheetFrame => {
  const { columns, cellWidth, cellHeight, heading, numbered = false, drawing = {} } = options;
  const print = Math.min(cellWidth / PRINTED_CELL.width, cellHeight / PRINTED_CELL.height);
  const width = columns * cellWidth;
  const inset = GRID_HEADER_INSET * print;
  const above = heading === undefined
    ? { texts: [], height: 0 }
    : headerBand(heading, '', { x: inset, y: inset, width: width - 2 * inset, maxHeight: Infinity, print });
  // Whole pixels, or a PNG would end in half a row.
  const headerHeight = Math.ceil(above.height);
  const rows = Math.max(Math.ceil(count / columns), 1);
  return {
    size: { width, height: rows * cellHeight + headerHeight, unit: 'px' },
    print,
    margin: 0,
    header: above.texts,
    headerHeight,
    footer: [],
    footerBand: 0,
    look: { show: { sanskrit: true, numbers: numbered }, drawing: { ...drawing, title: true }, sideInTitle: true },
    columns,
    cellWidth,
    cellHeight,
    figureHeight: cellHeight,
    gutter: 0,
    limit: Infinity,
  };
};

/** A pose alone stands for the whole asana, so nobody has asked for a side of it. */
const stepOf = (figure: PoseSpec | ExpandedStep): ExpandedStep =>
  ('pose' in figure ? figure : { pose: figure, label: figure.name, section: '', side: 'none' });

/**
 * Lay figures out in rows on one page that is as large as they need: a contact sheet of poses, or of the steps of
 * `expandSheet`, which bring their labels and the letter of their side. `skeletons` are drawn instead of solving the
 * figures, one for each, in the same order.
 */
export const layoutGrid = (
  figures: readonly (PoseSpec | ExpandedStep)[], options: GridOptions, skeletons?: readonly Skeleton[],
): PagedLayout =>
  layoutPages([{ name: '', repeat: 1, figures: figures.length }], { steps: figures.map(stepOf), skeletons }, gridFrame(figures.length, options));
