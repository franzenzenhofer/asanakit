/** How a cell of a sheet looks: read back from the printed pages of the bundled sheets, and of the poster of one. */
import { describe, expect, test } from 'vitest';
import {
  expandSheet, layoutGrid, layoutSheet, ORIENTATIONS, type PagedLayout, PAPER_IDS, type PlacedPose, renderSheetPages, type SheetSpec,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { pathContours } from './path-points.js';
import { cellIn, layerIn, linesIn, type PrintedLine } from './printed-words.js';

const sheets = [...bundledLibrary().sheets.values()];
const CASES = sheets.flatMap((sheet) => [2, 3, 4, 5, 6, 7, 8].map((columns) => ({ id: sheet.id, columns, sheet })));

type Format = Partial<Pick<SheetSpec['print'], 'paper' | 'orientation'>>;

const FORMATS = PAPER_IDS.flatMap((paper) => ORIENTATIONS.map((orientation): Format => ({ paper, orientation })));

const layoutOf = (sheet: SheetSpec, columns: number, format: Format = {}): PagedLayout =>
  layoutSheet({ ...sheet, print: { ...sheet.print, ...format, columns } });

/** The paper pages in every format, and the contact sheet. */
const layoutsOf = (sheet: SheetSpec, columns: number): PagedLayout[] =>
  [...FORMATS.map((format) => layoutOf(sheet, columns, format)), posterOf(sheet, columns)];

const posterOf = (sheet: SheetSpec, columns: number): PagedLayout =>
  layoutGrid(expandSheet(sheet), { columns, cellWidth: 250, cellHeight: 300, numbered: true, heading: sheet.name });

/** The faces of the two names of a pose. */
const TITLE = '600 normal';
const SANSKRIT = '400 italic';

const placedOn = (layout: PagedLayout): PlacedPose[] => layout.pages.flatMap(({ cells }) => cells.filter((cell) => cell.kind === 'pose'));

interface ReadCell {
  readonly cell: PlacedPose;
  readonly svg: string;
}

const readCells = (layout: PagedLayout): ReadCell[] => {
  const pages = renderSheetPages(layout);
  return placedOn(layout).map((cell) => ({ cell, svg: cellIn(pages, cell.index) }));
};

/** In the unit of the page. The letters of two lines may touch, they may not lie in each other. */
const TOUCH = 1e-6;

const overlaps = (a: PrintedLine, b: PrintedLine): boolean =>
  a.left < b.right - TOUCH && b.left < a.right - TOUCH && a.top < b.bottom - TOUCH && b.top < a.bottom - TOUCH;

const overlapsIn = (texts: readonly PrintedLine[]): string[] =>
  texts.flatMap((a, i) => texts.slice(i + 1).filter((b) => overlaps(a, b)).map((b) => `"${a.text}" and "${b.text}"`));

/** The texts of a cell that is drawn at its place on the page. */
const textsOf = ({ cell, svg }: ReadCell): PrintedLine[] => linesIn(svg.split(/data-section=|data-layer="footer"/)[0] ?? '', [cell.x, cell.y]);

const numberOf = (read: ReadCell): PrintedLine => {
  const number = textsOf(read).find(({ text }) => text === String(read.cell.index));
  if (number === undefined) throw new Error(`cell ${read.cell.index} has no number`);
  return number;
};

const sizesOf = (cells: readonly ReadCell[], wanted: string): Set<number> =>
  new Set(cells.flatMap(({ svg }) => layerIn(svg, 'names').filter(({ face }) => face === wanted).map(({ size }) => size)));

interface Ink {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** What the lines of a figure and its props cover, on its page. */
const inkOf = ({ cell, svg }: ReadCell): Ink => {
  const points = [...svg.matchAll(/ d="([^"]*)"/g)].flatMap(([, d = '']) => pathContours(d).flat());
  const [xs, ys] = [points.map(([x]) => cell.x + x), points.map(([, y]) => cell.y + y)];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
};

describe('the words of a cell', () => {
  test.each(CASES)('$id with $columns per row: no text lies on another one, and all names have one size', ({ sheet, columns }) => {
    for (const layout of layoutsOf(sheet, columns)) {
      const cells = readCells(layout);
      const wrong = layout.pages.flatMap(({ cells: onPage }) =>
        overlapsIn(cells.filter(({ cell }) => onPage.includes(cell)).flatMap(textsOf)));
      expect(wrong).toEqual([]);
      expect(sizesOf(cells, TITLE).size).toBe(1);
      expect(sizesOf(cells, SANSKRIT).size).toBe(1);
    }
  });

  test.each(CASES)('$id with $columns per row: the number stands in the top left corner, clear of the names', ({ sheet, columns }) => {
    for (const layout of layoutsOf(sheet, columns)) {
      const cells = readCells(layout);
      const places = cells.map((read) => {
        const number = numberOf(read);
        const beside = layerIn(read.svg, 'names', [read.cell.x, read.cell.y]).filter((line) => line.top < number.bottom);
        // A millimetre of print is the least that the eye takes for a gap.
        expect(Math.min(...beside.map(({ left }) => left))).toBeGreaterThan(number.right + layout.print);
        return `${(number.left - read.cell.x).toFixed(3)} ${(number.top - read.cell.y).toFixed(3)}`;
      });
      expect(new Set(places).size).toBe(1);
      expect(cells[0]?.cell.index).toBe(1);
    }
  });

  test('takes no more than two lines for a name with four columns, and never tears a word', () => {
    for (const sheet of sheets) {
      for (const { cell, svg } of readCells(layoutOf(sheet, 4))) {
        const title = layerIn(svg, 'names').filter(({ face }) => face === TITLE);
        expect(title.length).toBeLessThanOrEqual(2);
        expect(title.map(({ text }) => text).join(' ')).toBe(cell.step.label);
      }
    }
  });
});

/** The share of a stature that is air around a figure and its props, and a little for the round ends of the pen. */
const AIR = 0.25;

/** Heads count as wide as they are in every direction, so a figure that reaches beyond its mat may stand off by this share. */
const OFF_MIDDLE = 0.05;

/** The cells that stand side by side. */
const rowsOf = (cells: readonly ReadCell[]): ReadCell[][] => {
  const rows: ReadCell[][] = [];
  for (const read of cells) {
    const row = rows.at(-1);
    const last = row?.at(-1);
    if (row !== undefined && last !== undefined && last.cell.y === read.cell.y && last.cell.x < read.cell.x) row.push(read);
    else rows.push([read]);
  }
  return rows;
};

const edgesOf = (cells: readonly ReadCell[], layer: string): PrintedLine[] =>
  cells.flatMap(({ cell, svg }) => layerIn(svg, layer, [cell.x, cell.y]));

describe('the figure of a cell', () => {
  test.each(CASES)('$id with $columns per row: stands in the middle, in a row that is as high as its figures need', ({ sheet, columns }) => {
    for (const row of rowsOf(readCells(layoutOf(sheet, columns)))) {
      const inks = row.map(inkOf);
      const { y, height, stand: { scale } } = (row[0] as ReadCell).cell;
      row.forEach(({ cell }, i) => {
        const { left, right } = inks[i] as Ink;
        expect(Math.abs((left + right) / 2 - (cell.x + cell.width / 2)), cell.step.pose.id).toBeLessThan(OFF_MIDDLE * scale);
      });

      const names = Math.max(...edgesOf(row, 'names').map(({ bottom }) => bottom));
      const words = Math.min(y + height, ...edgesOf(row, 'words').map(({ top }) => top));
      const [above, below] = [Math.min(...inks.map(({ top }) => top)) - names, words - Math.max(...inks.map(({ bottom }) => bottom))];
      for (const free of [above, below]) {
        expect(free).toBeGreaterThan(0);
        expect(free).toBeLessThan(AIR * scale + 4);
      }
    }
  });
});
