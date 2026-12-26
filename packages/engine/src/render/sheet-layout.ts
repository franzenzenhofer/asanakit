/** The two kinds of sheet, and the measures they differ in: pages of paper, and one page as large as its cells need. */
import type { Skeleton } from '../core/types.js';
import type { PoseSpec, Problem } from '../format/index.js';
import type { SheetSpec } from '../format/sheet.js';
import { type ExpandedStep, figuresOf } from '../format/steps.js';
import { expandSheet } from '../sheet/index.js';
import { paperFor, type PaperSpec } from './paper.js';
import type { RenderOptions } from './scene.js';
import { footerWords, headerBand } from './sheet-bands.js';
import { layoutPages, type PagedLayout, type SheetFrame } from './sheet-cells.js';
import { measureFigures } from './sheet-figure.js';
import { fitPages } from './sheet-fit.js';
import { type SheetSection, TITLE_SHARE } from './sheet-rows.js';
import { depthOf } from './sheet-text.js';

/** All lengths in mm. */
const MARGIN = 10;
const GUTTER = 4;
const FOOTER_BAND = 8;

/** Between two rows, in widths of a cell: small figures stand closer together. It is never more than the gutter. */
const ROW_GAP = 0.1;

/** The baseline of the last line of a footer, from the bottom of the page. */
const FOOTER_BASELINE = MARGIN / 2;

/** The height of a figure, in widths of its cell. */
const FIGURE_RATIO = 1.05;

/** However long the words are, there is this height for a figure, and no sheet makes its highest figure smaller to save a page. */
const LEAST_FIGURE = 18;

/** Shares of a page that its words never pass, so there is always room for a figure and the words below it. */
const MAX_HEADER = 0.3;
const MAX_FOOTER = 0.1;
const MAX_NAMES = 0.2;

export interface SheetLayout extends PagedLayout {
  readonly sheet: SheetSpec;
  readonly paper: PaperSpec;
  /** How many figures stand in a row: the number of the sheet, or the one that was found for its pages. */
  readonly columns: number;
  /** What the sheet asks for and cannot have. It is drawn all the same, as near to it as possible. */
  readonly problems: readonly Problem[];
}

/** The measures of a sheet on paper: the width of the page decides how large a figure is. 1 unit is 1 mm. */
const paperFrame = ({ name, description = '', footer = '', print: { show, style } }: SheetSpec, paper: PaperSpec, columns: number): SheetFrame => {
  const { widthMm, heightMm } = paper;
  const inside = heightMm - 2 * MARGIN;
  const across = { x: MARGIN, width: widthMm - 2 * MARGIN, print: 1 };
  const below = footerWords(footer, { ...across, y: heightMm - FOOTER_BASELINE, maxHeight: inside * MAX_FOOTER });
  const footerBand = FOOTER_BAND + depthOf(below.block);
  const above = headerBand(name, description, { ...across, y: MARGIN, maxHeight: inside * MAX_HEADER });
  const cellWidth = (across.width - (columns - 1) * GUTTER) / columns;
  const page = inside - footerBand;
  const maxNames = page * MAX_NAMES;
  return {
    size: { width: widthMm, height: heightMm, unit: 'mm' },
    print: 1,
    margin: MARGIN,
    header: above.texts,
    headerHeight: above.height,
    footer: footer === '' ? [] : [below],
    footerBand,
    look: { show: { ...show, sideInTitle: false }, drawing: { style } },
    columns,
    cellWidth,
    figureHeight: cellWidth * FIGURE_RATIO,
    gutter: GUTTER,
    rowGap: Math.min(GUTTER, cellWidth * ROW_GAP),
    limit: heightMm - MARGIN - footerBand,
    // What a page leaves for the words of a step, also below the header and a section title.
    words: { lineWidth: cellWidth, maxNames, maxWords: page * (1 - TITLE_SHARE) - above.height - maxNames - LEAST_FIGURE },
  };
};

const sectionsOf = ({ sections }: SheetSpec): SheetSection[] =>
  sections.map(({ name, repeat, steps }) => ({ name, repeat, figures: steps.reduce((sum, step) => sum + figuresOf(step), 0) }));

/**
 * Lay a sheet, which must carry its poses, out on its paper, on as many pages as it needs. `skeletons` are drawn instead of solving the figures, one
 * for each step of `expandSheet`, in its order.
 */
export const layoutSheet = (sheet: SheetSpec, skeletons?: readonly Skeleton[]): SheetLayout => {
  const { columns, style } = sheet.print;
  const paper = paperFor(sheet.print);
  const figures = measureFigures(expandSheet(sheet), { drawing: { style } }, skeletons);
  const inRowsOf = (count: number, pages?: number): PagedLayout =>
    layoutPages(sectionsOf(sheet), figures, paperFrame(sheet, paper, count), pages === undefined ? undefined : { pages, leastFigure: LEAST_FIGURE });
  const found = typeof columns === 'number' ? { layout: inRowsOf(columns), columns, problems: [] } : fitPages(inRowsOf, columns.pages);
  return { ...found.layout, sheet, paper, columns: found.columns, problems: found.problems };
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

/** Shares of a cell of fixed height that its names and its cues never pass, so the figure always keeps a fifth. */
const CELL_WORDS = 0.4;

/** The share of the width of a cell that a line may take. The cells of a grid touch each other. */
const GRID_LINE = 0.92;

/** In mm of print. A grid has no margin, so its heading would touch the edge. */
const GRID_HEADER_INSET = 3;

/** A grid shows the asanas and not how they are practised. Its side has no line below the figure, so it goes with the name. */
const GRID_WORDS = { sanskrit: true, breath: false, count: false, side: false, notes: false, sideInTitle: true } as const;

/** The measures of a grid: the cells decide how large the page is. 1 unit is 1 pixel. */
const gridFrame = (count: number, options: GridOptions): SheetFrame => {
  const { columns, cellWidth, cellHeight, heading, numbered = false, drawing: { caption = false, ...drawing } = {} } = options;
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
    look: { show: { ...GRID_WORDS, numbers: numbered, cues: caption }, drawing },
    columns,
    cellWidth,
    cellHeight,
    figureHeight: cellHeight,
    gutter: 0,
    rowGap: 0,
    limit: Infinity,
    words: { lineWidth: cellWidth * GRID_LINE, maxNames: cellHeight * CELL_WORDS, maxWords: cellHeight * CELL_WORDS },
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
): PagedLayout => {
  const frame = gridFrame(figures.length, options);
  return layoutPages([{ name: '', repeat: 1, figures: figures.length }], measureFigures(figures.map(stepOf), frame.look, skeletons), frame);
};
