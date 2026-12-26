/** How wide a text is, from the table of letter widths: without a font file and without a browser. */
import { FONT_WIDTHS } from './font-widths.js';
import type { FontFace } from './font.js';

/** Widths are given for a font size of this. */
const UNITS = 1000;

interface Widths {
  readonly byCharacter: ReadonlyMap<string, number>;
  readonly widest: number;
}

const readWidths = (groups: Readonly<Record<number, string>>): Widths => {
  const entries = Object.entries(groups).map(([width, characters]) => ({ width: Number(width), characters }));
  return {
    byCharacter: new Map(entries.flatMap(({ width, characters }) => [...characters].map((c) => [c, width] as const))),
    widest: Math.max(...entries.map(({ width }) => width)),
  };
};

const FACE_WIDTHS: ReadonlyMap<string, Widths> = new Map(
  Object.entries(FONT_WIDTHS).map(([file, groups]) => [file, readWidths(groups)]),
);

/**
 * How wide a line of text is, in thousandths of the font size. These are whole numbers, so the parts of a line can be
 * added up in any order. A character that is not in the table counts as the widest one that is: such a line rather
 * breaks too early than runs out of the picture.
 */
export const unitsOf = (text: string, { file }: FontFace): number => {
  const widths = FACE_WIDTHS.get(file);
  if (widths === undefined) throw new Error(`No letter widths for the font file ${file}. Write them with \`npm run font:widths\``);
  const { byCharacter, widest } = widths;
  let units = 0;
  for (const character of text.normalize('NFC')) units += byCharacter.get(character) ?? widest;
  return units;
};

const lengthOf = (units: number, size: number): number => (units * size) / UNITS;

export const measureText = (text: string, face: FontFace, size: number): number => lengthOf(unitsOf(text, face), size);

/** Whether a line of so many units is short enough. */
export type Fits = (units: number) => boolean;

export const fitsIn = (size: number, width: number): Fits => (units) => lengthOf(units, size) <= width;
