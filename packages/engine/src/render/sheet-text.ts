/** Text on a sheet: how small it may be, and a set text with its place, its colour and its alignment. */
import type { Style } from './styles.js';
import type { SvgNode } from './svg.js';
import { drawText, type TextBlock } from './text.js';

/** In mm of print, 8 points. Below it a teacher cannot read a page that lies beside the mat. */
export const SMALLEST_PRINT = 2.8;

/** In mm of print, 12 points: what is read as running text, where there is room for it. */
export const BODY_PRINT = 4.23;

/** The share of a cell that a line of words may take. It leaves room for the letters of a browser without the font: they can be wider. */
export const TEXT_WIDTH = 0.92;

/** From the top of a text to its first baseline, and from its last one to its end, in sizes of the text. */
export const FIRST_BASELINE = 1.15;
export const FOOT = 0.5;

export const between = (least: number, value: number, most: number): number => Math.min(Math.max(value, least), most);

export interface PrintedText {
  readonly block: TextBlock;
  /** Where every line begins, has its middle or ends, as `anchor` says, and the height of the first baseline. */
  readonly at: readonly [x: number, y: number];
  readonly tone: 'color' | 'muted';
  readonly anchor: 'start' | 'middle' | 'end';
}

/** From the first baseline of a text down to its last one. */
export const depthOf = ({ lines }: TextBlock): number => lines.at(-1)?.dy ?? 0;

export const movedDown = (text: PrintedText, by: number): PrintedText => ({ ...text, at: [text.at[0], text.at[1] + by] });

export const drawPrintedText = ({ block, at, tone, anchor }: PrintedText, { text }: Style): SvgNode[] =>
  drawText(block, at, { fill: text[tone], 'font-family': text.fontFamily, 'text-anchor': anchor === 'start' ? undefined : anchor });
