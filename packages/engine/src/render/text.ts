import type { Vec2 } from '../core/vec2.js';
import type { FontFace } from './font.js';
import { breakLines, fitsWhole, isTorn, type MeasuredText, measureWords } from './line-break.js';
import { textEl, type AttrValue, type SvgNode } from './svg.js';
import { fitsIn } from './text-width.js';

/** From one baseline to the next inside a paragraph, in font sizes. */
export const LINE_STEP = 1.2;

/** What is added to a line step where a new paragraph begins, in font sizes. */
export const PARAGRAPH_GAP = 0.35;

/** The room a text has, and how small it may become to stay in it. Lengths are in the units of the picture. */
export interface TextRoom {
  readonly face: FontFace;
  /** The size of a text that fits as it is. */
  readonly size: number;
  /** The smallest size that still reads well. */
  readonly minSize: number;
  readonly width: number;
  /** The height to keep to as long as the size does not go below `minSize`. */
  readonly height: number;
  /** The number of lines to keep to as long as the size does not go below `minSize`. */
  readonly lines?: number;
  /** The height that is never passed, even if a very long text gets smaller than `minSize` for it. */
  readonly maxHeight: number;
}

export interface TextLine {
  readonly text: string;
  /** Which of the paragraphs it belongs to, from 0. */
  readonly paragraph: number;
  /** From the first baseline of the text down to the baseline of this line. */
  readonly dy: number;
}

export interface TextBlock {
  readonly face: FontFace;
  readonly size: number;
  readonly lines: readonly TextLine[];
  readonly height: number;
  /** A word was too wide for a line and is broken where it has no hyphen of its own. */
  readonly torn: boolean;
}

/** Measured once, however many sizes are tried. */
const measured = (paragraphs: readonly string[], { face }: TextRoom): MeasuredText[] => paragraphs.map((text) => measureWords(text, face));

const blockOf = (paragraphs: readonly MeasuredText[], { face, width }: TextRoom, size: number): TextBlock => {
  const fits = fitsIn(size, width);
  const lines = paragraphs
    .flatMap((words, paragraph) => breakLines(words, fits).map((text) => ({ text, paragraph })))
    .map(({ text, paragraph }, i) => ({ text, paragraph, dy: size * (i * LINE_STEP + paragraph * PARAGRAPH_GAP) }));
  const last = lines.at(-1);
  const torn = paragraphs.some((words) => isTorn(words, fits));
  return { face, size, lines, height: last === undefined ? 0 : last.dy + size * LINE_STEP, torn };
};

const STEPS_TO_MINIMUM = 20;

/** Each step below the minimum is this share of the one before. 100 of them lead to a size of nothing. */
const SMALLER = 0.9;
const STEPS_BELOW_MINIMUM = 100;

const sizesDownTo = ({ size, minSize }: TextRoom): number[] =>
  Array.from({ length: STEPS_TO_MINIMUM + 1 }, (_, i) => size - ((size - minSize) * i) / STEPS_TO_MINIMUM);

const sizesBelow = ({ minSize }: TextRoom): number[] =>
  Array.from({ length: STEPS_BELOW_MINIMUM }, (_, i) => minSize * SMALLER ** (i + 1));

/** The paragraphs in this size, if no word is broken and height and number of lines are kept. */
const blockWithin = (paragraphs: readonly MeasuredText[], room: TextRoom, size: number): TextBlock | undefined => {
  const { width, height, maxHeight, lines = Infinity } = room;
  const fits = fitsIn(size, width);
  if (!paragraphs.every((words) => fitsWhole(words, fits))) return undefined;
  const block = blockOf(paragraphs, room, size);
  return block.height <= Math.min(height, maxHeight) && block.lines.length <= lines ? block : undefined;
};

/**
 * Set paragraphs as large as their room allows, down to the minimum size: no word is broken, and the height and
 * the number of lines are kept.
 * Where that is impossible, the text has the minimum size, takes the height it needs and breaks a word that is too
 * wide. Only a text that would pass `maxHeight` gets smaller still. No letter is ever left out.
 */
export const fitText = (texts: readonly string[], room: TextRoom): TextBlock => {
  const paragraphs = measured(texts, room);
  for (const size of sizesDownTo(room)) {
    const block = blockWithin(paragraphs, room, size);
    if (block !== undefined) return block;
  }
  const smallest = blockOf(paragraphs, room, room.minSize);
  if (smallest.height <= room.maxHeight) return smallest;
  for (const size of sizesBelow(room)) {
    const block = blockOf(paragraphs, room, size);
    if (block.height <= room.maxHeight) return block;
  }
  throw new Error(`A text has no room: ${room.width} wide and ${room.maxHeight} high`);
};

/** Set texts that belong together in one size: the largest at which each of them has room. */
export const fitTexts = (texts: readonly string[], room: TextRoom): TextBlock[] => {
  const size = Math.min(...texts.map((text) => fitText([text], room).size));
  return texts.map((text) => blockOf(measured([text], room), room, size));
};

/** Whether each of these texts can keep to its room without getting smaller than `minSize`. */
export const hasRoom = (texts: readonly string[], room: TextRoom): boolean =>
  texts.every((text) => blockWithin(measured([text], room), room, room.minSize) !== undefined);

/** Draw a text. `x` and `y` are where its first baseline is; the attributes say its colour and alignment. */
export const drawText = (block: TextBlock, [x, y]: Vec2, attrs: Readonly<Record<string, AttrValue>>): SvgNode[] =>
  block.lines.map(({ text, dy }) =>
    textEl(
      'text',
      {
        x,
        y: y + dy,
        ...attrs,
        'font-size': block.size,
        'font-weight': block.face.weight === 400 ? undefined : block.face.weight,
        'font-style': block.face.style === 'normal' ? undefined : block.face.style,
      },
      text,
    ),
  );
