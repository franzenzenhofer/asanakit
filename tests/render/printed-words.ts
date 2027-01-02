/** The words of a printed page, read back from its SVG and measured with the font files themselves, kerning included. */
import { FONT } from '@franzenzenhofer/asanakit-engine';
import type { Font } from 'fontkit';
import { readFont } from '../../scripts/font-widths.js';

/** One line of print on its page, in mm. */
export interface PrintedLine {
  readonly face: string;
  readonly text: string;
  readonly size: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

const fonts = new Map<string, Font>();
for (const { file, weight, style } of FONT.faces) fonts.set(`${weight} ${style}`, await readFont(file));

const attribute = (tag: string, name: string): string | undefined => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];

const unescape = (text: string): string => text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');

/** Weight and style, as in "600 normal". */
const faceOf = (tag: string): string => `${attribute(tag, 'font-weight') ?? '400'} ${attribute(tag, 'font-style') ?? 'normal'}`;

/** The widths of texts in units of their font. The pages of a sheet print the same words again in every format. */
const advances = new Map<string, number>();

const advanceOf = (font: Font, face: string, text: string): number => {
  const key = `${face} ${text}`;
  const advance = advances.get(key) ?? font.layout(text).advanceWidth;
  advances.set(key, advance);
  return advance;
};

const widthOf = (face: string, text: string, size: number): number => {
  const font = fonts.get(face);
  if (font === undefined) throw new Error(`no bundled face is ${face}`);
  return (advanceOf(font, face, text) * size) / font.unitsPerEm;
};

/** The share of a line that lies left of its x. */
const SHARES: Readonly<Record<string, number>> = { start: 0, middle: 0.5, end: 1 };

/** Capitals and their accents reach up to 0.9 of the size in every face, the letters below the line down to 0.25. */
const lineOf = (tag: string, escaped: string, [dx, dy]: readonly [number, number]): PrintedLine => {
  const text = unescape(escaped);
  const [x, y, size] = ['x', 'y', 'font-size'].map((name) => Number(attribute(tag, name))) as [number, number, number];
  const face = faceOf(tag);
  const width = widthOf(face, text, size);
  const left = dx + x - width * (SHARES[attribute(tag, 'text-anchor') ?? 'start'] ?? NaN);
  return { face, text, size, left, right: left + width, top: dy + y - size * 0.9, bottom: dy + y + size * 0.25 };
};

/** Every line in a piece of SVG that starts at `origin` of its page. */
export const linesIn = (svg: string, origin: readonly [number, number] = [0, 0]): PrintedLine[] =>
  [...svg.matchAll(/(<text[^>]*>)([^<]*)</g)].map(([, tag = '', text = '']) => lineOf(tag, text, origin));

/** The lines of one layer: `header`, `footer`, or the `names` and the `words` of a cell. */
export const layerIn = (svg: string, layer: string, origin?: readonly [number, number]): PrintedLine[] =>
  linesIn(new RegExp(`<g data-layer="${layer}">(.*?)</g>`, 's').exec(svg)?.[1] ?? '', origin);

/** The cells of printed pages by their number. A page is split once, however many of its cells are asked for. */
const cellsOf = new WeakMap<readonly string[], ReadonlyMap<string, string>>();

const splitIntoCells = (pages: readonly string[]): ReadonlyMap<string, string> => {
  const [, ...cells] = pages.join('').split('data-cell=');
  const all = new Map<string, string>();
  for (const cell of cells) {
    const [, number, svg] = /^"(\d+)">(.*)$/s.exec(cell) ?? [];
    if (number !== undefined && svg !== undefined && !all.has(number)) all.set(number, svg);
  }
  cellsOf.set(pages, all);
  return all;
};

/** The SVG of the cell with this number, from its own corner. */
export const cellIn = (pages: readonly string[], index: number): string => {
  const cell = (cellsOf.get(pages) ?? splitIntoCells(pages)).get(String(index));
  if (cell === undefined) throw new Error(`no cell ${index}`);
  return cell;
};

/** A line that is broken inside a word has no space there and a hyphen more, so neither counts. */
export const lettersOf = (text: string): string => text.replace(/[\s-]/g, '');

export const lettersIn = (lines: readonly PrintedLine[]): string => lettersOf(lines.map(({ text }) => text).join(''));
