/** The pages of a sheet for the screen. They are the pages that are printed, and what they say in words. */
import {
  layoutSheet, renderSheetPages, type ExpandedStep, type PlacedCell, type Orientation, type PaperId, type Problem, type SheetLayout, type SheetSpec,
} from '@franzenzenhofer/asanakit-engine';
import { figureWords } from './figure-words.js';
import { roundsWords, stepWordsOf } from './step-words.js';

export interface PaperText {
  readonly kind: 'section' | 'step';
  readonly text: string;
}

/** The place of one figure with its words, in the units of the picture. */
export interface PaperCell {
  /** As it is printed, counted from 1 through the whole sheet. */
  readonly number: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface PaperPage {
  /** Its paper and the way it lies, such as "a4-portrait": what a printer has to be told. */
  readonly format: `${PaperId}-${Orientation}`;
  readonly svg: string;
  /** The paper in CSS pixels, so in the units of its picture. */
  readonly width: number;
  readonly height: number;
  /** In widths of the letters of the page: so wide that the smallest letters on it are as large as those of the page around it. */
  readonly readableWidth: number;
  /** The empty edge at each side, as a share of the width. */
  readonly edge: number;
  /** Everything on it for somebody who cannot see it, in the order in which it is read. */
  readonly texts: readonly PaperText[];
  readonly cells: readonly PaperCell[];
}

export interface PaperPages {
  readonly pages: readonly PaperPage[];
  /** How many figures stand in a row: the number of the sheet, or the one that was found for its pages. */
  readonly columns: number;
  /** The sheet asks for fewer pages than it can have. */
  readonly tooMany?: { readonly wanted: number; readonly needed: number };
}

const PX_PER_MM = 96 / 25.4;

const LETTERS = /font-size="([\d.]+)"/g;

/** In millimetres. The picture is the one place that has all letters, those of the page number too. */
const smallestLetters = (pages: readonly string[]): number =>
  Math.min(...pages.flatMap((svg) => [...svg.matchAll(LETTERS)].map(([, size]) => Number(size))));

const sayStep = (step: ExpandedStep, index: number, { sheet }: SheetLayout): string => {
  const said = figureWords({ pose: step.pose }, stepWordsOf([step], index));
  return [said, ...(sheet.print.show.cues ? step.pose.cues : [])].join(' ');
};

const textOf = (cell: PlacedCell, layout: SheetLayout): PaperText => {
  if (cell.kind === 'pose') return { kind: 'step', text: sayStep(cell.step, cell.index, layout) };
  const words = [cell.name, roundsWords(cell.repeat)].filter((text) => text !== undefined && text !== '');
  return { kind: 'section', text: words.join(', ') };
};

const placeOf = (cell: PlacedCell): readonly PaperCell[] =>
  (cell.kind === 'section' ? [] : [{
    number: cell.index, x: cell.x * PX_PER_MM, y: cell.y * PX_PER_MM, width: cell.width * PX_PER_MM, height: cell.height * PX_PER_MM,
  }]);

type TooMany = Extract<Problem, { readonly code: 'too-many-pages' }>;

const tooManyIn = ({ problems }: SheetLayout): Pick<PaperPages, 'tooMany'> => {
  const found = problems.find((problem): problem is TooMany => problem.code === 'too-many-pages');
  return found === undefined ? {} : { tooMany: { wanted: found.wanted, needed: found.needed } };
};

/** For a sheet that carries every asana whole. */
export const layPages = (sheet: SheetSpec): PaperPages => {
  const layout = layoutSheet(sheet);
  const { widthMm, heightMm } = layout.paper;
  const drawn = renderSheetPages(layout);
  const format = `${sheet.print.paper}-${sheet.print.orientation}` as const;
  const size = { format, width: widthMm * PX_PER_MM, height: heightMm * PX_PER_MM, readableWidth: widthMm / smallestLetters(drawn), edge: layout.margin / widthMm };
  return {
    pages: layout.pages.map(({ cells }, index) => ({
      ...size, svg: drawn[index] as string, texts: cells.map((cell) => textOf(cell, layout)), cells: cells.flatMap(placeOf),
    })),
    columns: layout.columns,
    ...tooManyIn(layout),
  };
};
