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
import { measureFigures, type SheetFigure, type SheetFigures } from './sheet-figure.js';
import { breakPages, figureHeightOf, measureRows, type PlacedRow, type RowFrame, type SheetSection, titleBand } from './sheet-rows.js';
import { commonScale, floorLine, standAt } from './sheet-scale.js';
import { movedDown, type PrintedText } from './sheet-text.js';

export interface PlacedPose {
  readonly kind: 'pose';
  readonly x: number;
  readonly y: number;
  readonly width: number;
  /** The same in a whole row: the longest words of the row decide it. */
  readonly height: number;
  readonly step: ExpandedStep;
  /** 1-based position across the whole sheet. */
  readonly index: number;
  /** The figure that is drawn, and that the scale of the sheet was measured on. */
  readonly skeleton: Skeleton;
  /** Size and place of the figure in this cell. The scale, for one stature, is the same on the whole sheet. */
  readonly stand: Stand;
  /** What is written above and below the figure, from the corner of the cell. Empty where the picture has its own words. */
  readonly names: readonly PrintedText[];
  readonly words: readonly PrintedText[];
}

export interface PlacedSection {
  readonly kind: 'section';
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly name: string;
  /** How often the section is practised. */
  readonly repeat: number;
  readonly texts: readonly PrintedText[];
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
  /** At the top of page 1. */
  readonly header: readonly PrintedText[];
  /** At the bottom of every page, beside its number. */
  readonly footer: readonly PrintedText[];
  /** The height that belongs to the footer and the page number. Without it the pages have neither. */
  readonly footerBand: number;
  /** What is printed, and how the figures are drawn. */
  readonly look: {
    readonly show: Pick<SheetSpec['print']['show'], 'sanskrit' | 'numbers'>;
    readonly drawing: RenderOptions;
    /** The letter of the side is part of the title, where no words below the figure could have it. */
    readonly sideInTitle: boolean;
  };
  readonly pages: readonly SheetPageLayout[];
}

/** The measures of a sheet, before anything has its place. */
export interface SheetFrame extends Omit<PagedLayout, 'pages'>, RowFrame {
  readonly size: PagedLayout['size'];
  readonly cellWidth: number;
}

const placeTitle = (section: SheetSection, y: number, frame: SheetFrame): PlacedSection => {
  const { texts, height } = titleBand(section, y, frame);
  const { name, repeat } = section;
  return { kind: 'section', x: frame.margin, y, width: frame.size.width - 2 * frame.margin, height, name, repeat, texts };
};

const wordsIn = ({ around }: SheetFigure, wordsStart: number): Pick<PlacedPose, 'names' | 'words'> =>
  around === undefined
    ? { names: [], words: [] }
    : { names: around.names, words: around.words.map((text) => movedDown(text, wordsStart)) };

const placeRow = (row: PlacedRow, figureHeight: number, scale: number, frame: SheetFrame): PlacedCell[] => {
  const { title, index, figures, y, titleHeight, nameBand, wordBand } = row;
  const { margin, cellWidth, gutter } = frame;
  const room = { width: cellWidth, top: nameBand, bottom: nameBand + figureHeight };
  const line = floorLine(figures.map(({ content }) => content), room, scale);
  const cells = figures.map((figure, col): PlacedPose => ({
    kind: 'pose',
    x: margin + col * (cellWidth + gutter),
    y: y + titleHeight,
    width: cellWidth,
    height: frame.cellHeight ?? nameBand + figureHeight + wordBand,
    step: figure.step,
    index: index + col,
    skeleton: figure.skeleton,
    stand: standAt(line, figure.content, room, scale),
    ...wordsIn(figure, room.bottom),
  }));
  return title === undefined ? cells : [placeTitle(title, y, frame), ...cells];
};

/** Lay the figures of the sections out in rows and pages. */
export const layoutPages = (sections: readonly SheetSection[], content: SheetFigures, frame: SheetFrame): PagedLayout => {
  const { size, print, margin, header, footer, footerBand, look, cellWidth } = frame;
  const figures = measureFigures(content, look, { width: cellWidth, height: frame.cellHeight ?? frame.figureHeight });
  const rows = measureRows(sections, figures, frame);
  const figureHeight = figureHeightOf(rows, frame);
  const scale = commonScale(figures.map((figure) => figure.content), { width: cellWidth, top: 0, bottom: figureHeight });
  const pages = breakPages(rows, figureHeight, frame).map((placed, i) => ({
    page: i + 1,
    cells: placed.flatMap((row) => placeRow(row, figureHeight, scale, frame)),
  }));
  return { size, print, margin, header, footer, footerBand, look, pages };
};
