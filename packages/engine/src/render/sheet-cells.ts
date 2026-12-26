/**
 * Which cell stands where on which page, and how large all figures are drawn. Every sheet goes through here, whether
 * it is made for paper or is one large picture: `sheet-layout.ts` says what the two differ in. Pure math, nothing is
 * drawn. The scale belongs to the sheet and not to a page, so pages can be drawn one by one.
 */
import type { Skeleton } from '../core/types.js';
import type { ExpandedStep } from '../format/steps.js';
import type { Stand } from './project.js';
import type { RenderOptions } from './scene.js';
import { type SheetFigure, wordFigures } from './sheet-figure.js';
import { breakPages, figureHeightOf, measureRows, type PlacedRow, type RowFrame, type SheetSection, sizeRows, titleBand } from './sheet-rows.js';
import { commonScale, floorLine, smallerScales, standAt } from './sheet-scale.js';
import { movedDown, type PrintedText } from './sheet-text.js';
import type { StepWords, WordsRoom, WordsShown } from './step-words.js';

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
  /** The number of the step, if the sheet prints it. No name reaches into its place. */
  readonly number?: PrintedText;
  /** What is written above and below the figure, from the corner of the cell. */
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
    readonly show: WordsShown;
    readonly drawing: RenderOptions;
  };
  readonly pages: readonly SheetPageLayout[];
}

/** The measures of a sheet, before anything has its place. */
export interface SheetFrame extends Omit<PagedLayout, 'pages'>, RowFrame {
  readonly size: PagedLayout['size'];
  readonly cellWidth: number;
  /** The room for the words of a step. */
  readonly words: Pick<WordsRoom, 'lineWidth' | 'maxNames' | 'maxWords'>;
}

const placeTitle = (section: SheetSection, y: number, frame: SheetFrame): PlacedSection => {
  const { texts, height } = titleBand(section, y, frame);
  const { name, repeat } = section;
  return { kind: 'section', x: frame.margin, y, width: frame.size.width - 2 * frame.margin, height, name, repeat, texts };
};

const wordsIn = ({ number, names, words }: StepWords, wordsStart: number): Pick<PlacedPose, 'number' | 'names' | 'words'> =>
  ({ ...(number === undefined ? {} : { number }), names, words: words.map((text) => movedDown(text, wordsStart)) });

const placeRow = (row: PlacedRow, scale: number, frame: SheetFrame): PlacedCell[] => {
  const { title, index, figures, y, titleHeight, nameBand, figureHeight, wordBand } = row;
  const { margin, cellWidth, gutter } = frame;
  const titles = title === undefined ? [] : [placeTitle(title, y, frame)];
  if (figures.length === 0) return titles;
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
    ...wordsIn(figure.around, room.bottom),
  }));
  return [...titles, ...cells];
};

/** A number of pages that a sheet should keep to, and how small its figures may become for it. */
export interface PageLimit {
  readonly pages: number;
  /** The height that the highest figure keeps at least. */
  readonly leastFigure: number;
}

/**
 * Lay the figures of the sections out in rows and pages. With a limit they are as large as it allows. Where they would be too
 * small to keep to it, they have the smallest size, so the sheet has as few pages as it can have.
 */
export const layoutPages = (sections: readonly SheetSection[], figures: readonly SheetFigure[], frame: SheetFrame, limit?: PageLimit): PagedLayout => {
  const { size, print, margin, header, footer, footerBand, look, cellWidth } = frame;
  const rows = measureRows(sections, wordFigures(figures, look, { width: cellWidth, print, ...frame.words }), frame);
  const contents = figures.map(({ content }) => content);
  const mostHeight = figureHeightOf(rows, frame);
  const largest = commonScale(contents, { width: cellWidth, top: 0, bottom: mostHeight });
  const pagesAt = (scale: number): PlacedRow[][] => breakPages(sizeRows(rows, mostHeight, scale, frame), frame);

  const smaller = limit === undefined ? [] : smallerScales(contents, largest, limit.leastFigure);
  const keepsTo = (scale: number): boolean => limit === undefined || pagesAt(scale).length <= limit.pages;
  const scale = [largest, ...smaller].find(keepsTo) ?? smaller.at(-1) ?? largest;
  const pages = pagesAt(scale).map((placed, i) => ({ page: i + 1, cells: placed.flatMap((row) => placeRow(row, scale, frame)) }));
  return { size, print, margin, header, footer, footerBand, look, pages };
};
