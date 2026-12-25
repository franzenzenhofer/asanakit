import type { SheetSpec } from '../format/sheet.js';
import type { ExpandedStep } from '../format/steps.js';
import type { Skeleton } from '../core/types.js';
import { expandSheet, type PoseSources } from '../sheet/index.js';
import { paperFor, type PaperSpec } from './paper.js';
import type { Stand } from './project.js';
import { measureFigures, type SheetFigure } from './sheet-figure.js';
import { commonScale, type FigureRoom, floorLine, standAt } from './sheet-scale.js';

/** All lengths in mm - 1 SVG unit on a sheet page is 1 mm on paper. */
const MARGIN = 10;
const GUTTER = 4;
const HEADER_BAND = 16;
const FOOTER_BAND = 8;
const SECTION_BAND = 8;
const CELL_RATIO = 1.32;
const CAPTION_BAND = 5;
/** What a section title needs above its first row of cells. */
const SECTION_ROOM = SECTION_BAND + GUTTER;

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
  /** Size and place of the figure in this cell. The scale, in mm for one stature, is the same on the whole sheet. */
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

export interface SheetLayout {
  readonly sheet: SheetSpec;
  readonly paper: PaperSpec;
  readonly margin: number;
  readonly footerBand: number;
  readonly cellWidth: number;
  readonly cellHeight: number;
  readonly captionBand: number;
  readonly pages: readonly SheetPageLayout[];
}

export interface SheetLayoutOptions {
  /** Solved skeletons to draw instead of solving the figures, keyed by `skeletonKey(pose)`. */
  readonly skeletons?: ReadonlyMap<string, Skeleton>;
}

/** The measures every page of a sheet shares. */
interface Grid {
  readonly paper: PaperSpec;
  readonly contentWidth: number;
  readonly cellWidth: number;
  readonly cellHeight: number;
  readonly captionBand: number;
  /** No cell reaches below this height. */
  readonly limit: number;
}

/** A pose cell that has its place on a page, but no scale yet. */
interface PoseSlot extends Omit<PlacedPose, 'step' | 'skeleton' | 'stand'> {
  readonly figure: SheetFigure;
}

type Slot = PoseSlot | PlacedSection;

interface Cursor {
  y: number;
  col: number;
  cells: Slot[];
  pages: Slot[][];
}

const topOf = (page: number): number => MARGIN + (page === 1 ? HEADER_BAND : 0);

/**
 * How high a cell can be and still stand on every page of the sheet, under a section title as well. Page 1 decides:
 * its header takes more room than a section title does on the pages after it.
 */
const tallestCell = (steps: readonly ExpandedStep[], limit: number): number => {
  const opensWithTitle = steps[0] !== undefined && steps[0].section !== '';
  return limit - topOf(1) - (opensWithTitle ? SECTION_ROOM : 0);
};

const gridOf = (sheet: SheetSpec, steps: readonly ExpandedStep[]): Grid => {
  const paper = paperFor(sheet);
  const contentWidth = paper.widthMm - 2 * MARGIN;
  const cellWidth = (contentWidth - (sheet.columns - 1) * GUTTER) / sheet.columns;
  const captionBand = sheet.show.breath || sheet.show.sanskrit ? CAPTION_BAND : 0;
  const limit = paper.heightMm - MARGIN - FOOTER_BAND;
  const cellHeight = Math.min(cellWidth * CELL_RATIO + captionBand, tallestCell(steps, limit));
  return { paper, contentWidth, cellWidth, cellHeight, captionBand, limit };
};

/** Break a sheet into pages: a fixed grid of pose cells with full-width section bands. */
const paginate = (figures: readonly SheetFigure[], columns: number, grid: Grid): Slot[][] => {
  const { contentWidth, cellWidth, cellHeight, limit } = grid;
  const cursor: Cursor = { y: topOf(1), col: 0, cells: [], pages: [] };

  const breakPage = (): void => {
    cursor.pages.push(cursor.cells);
    cursor.cells = [];
    cursor.y = topOf(cursor.pages.length + 1);
    cursor.col = 0;
  };

  const endRow = (): void => {
    if (cursor.col === 0) return;
    cursor.y += cellHeight + GUTTER;
    cursor.col = 0;
  };

  // An empty page already has all the room there is; leaving it would print it blank.
  const ensureRoom = (height: number): void => {
    if (cursor.cells.length > 0 && cursor.y + height > limit) breakPage();
  };

  let section = '';
  let index = 0;

  for (const figure of figures) {
    const { step } = figure;
    if (step.section !== section && step.section !== '') {
      section = step.section;
      endRow();
      // A section band directly at the page bottom would orphan its title.
      ensureRoom(SECTION_ROOM + cellHeight);
      cursor.cells.push({
        kind: 'section',
        x: MARGIN,
        y: cursor.y,
        width: contentWidth,
        height: SECTION_BAND,
        name: step.section,
      });
      cursor.y += SECTION_BAND + GUTTER * 0.5;
    }

    if (cursor.col >= columns) endRow();
    if (cursor.col === 0) ensureRoom(cellHeight);

    index += 1;
    cursor.cells.push({
      kind: 'pose',
      x: MARGIN + cursor.col * (cellWidth + GUTTER),
      y: cursor.y,
      width: cellWidth,
      height: cellHeight,
      figure,
      index,
    });
    cursor.col += 1;
  }

  cursor.pages.push(cursor.cells);
  return cursor.pages;
};

/** Give every figure of a page its size and its floor. Cells of one row have the same `y`, and so one floor line. */
const standPage = (cells: readonly Slot[], room: FigureRoom, scale: number): PlacedCell[] =>
  cells.map((slot) => {
    if (slot.kind === 'section') return slot;
    const row = cells.flatMap((other) => (other.kind === 'pose' && other.y === slot.y ? [other.figure.content] : []));
    const { figure, ...place } = slot;
    const { step, skeleton, content } = figure;
    return { ...place, step, skeleton, stand: standAt(floorLine(row, room, scale), content, room, scale) };
  });

/**
 * Lay a sheet out: which cell stands where on which page, and how large all its figures are drawn. Pure math -
 * rendering happens elsewhere. The scale belongs to the sheet and not to a page, so pages can be drawn one by one.
 */
export const layoutSheet = (
  sheet: SheetSpec,
  sources: PoseSources = {},
  { skeletons }: SheetLayoutOptions = {},
): SheetLayout => {
  const steps = expandSheet(sheet, sources);
  const grid = gridOf(sheet, steps);
  const { paper, cellWidth, cellHeight, captionBand } = grid;
  const size = { width: cellWidth, height: cellHeight - captionBand };
  const figures = measureFigures(steps, sheet, size, skeletons);
  const room = { width: size.width, top: Math.max(...figures.map((figure) => figure.nameBand)), bottom: size.height };
  const scale = commonScale(figures.map((figure) => figure.content), room);

  return {
    sheet,
    paper,
    margin: MARGIN,
    footerBand: FOOTER_BAND,
    cellWidth,
    cellHeight,
    captionBand,
    pages: paginate(figures, sheet.columns, grid).map((cells, i) => ({
      page: i + 1,
      cells: standPage(cells, room, scale),
    })),
  };
};
