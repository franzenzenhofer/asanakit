import type { Vec2 } from '../core/vec2.js';
import { FONT_WIDTHS } from './font-widths.js';
import type { FontFace } from './font.js';
import { textEl, type AttrValue, type SvgNode } from './svg.js';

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
}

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
 * How wide a line of text is. A character that is not in the table counts as the widest one that is: such a line
 * rather breaks too early than runs out of the picture.
 */
export const measureText = (text: string, { file }: FontFace, size: number): number => {
  const widths = FACE_WIDTHS.get(file);
  if (widths === undefined) throw new Error(`No letter widths for the font file ${file}. Write them with \`npm run font:widths\``);
  const { byCharacter, widest } = widths;
  const units = [...text.normalize('NFC')].reduce((sum, character) => sum + (byCharacter.get(character) ?? widest), 0);
  return (units * size) / UNITS;
};

/** Whether a line is short enough. */
type Fits = (line: string) => boolean;

const joinWhileFitting = (parts: readonly string[], separator: string, fits: Fits): string[] =>
  parts.reduce<string[]>((lines, part) => {
    const last = lines.at(-1);
    const longer = last === undefined ? part : last + separator + part;
    return last !== undefined && fits(longer) ? [...lines.slice(0, -1), longer] : [...lines, part];
  }, []);

/** A letter and the accents that follow it stay together. */
const lettersOf = (word: string): string[] => word.match(/\P{M}\p{M}*|\p{M}+/gu) ?? [];

/** A no-break space is not in this list. */
const wordsOf = (text: string): string[] => text.split(/[ \t\r\n]+/).filter((word) => word !== '');

/** A word that is too wide on its own, in pieces that are not: after its hyphens, and between letters where that is not enough. */
const breakWord = (word: string, fits: Fits): string[] => {
  const pieces = word.split(/(?<=\p{L}-)(?=\p{L})/u).flatMap((piece) => (fits(piece) ? [piece] : joinWhileFitting(lettersOf(piece), '', fits)));
  return joinWhileFitting(pieces, '', fits);
};

/** Lines that are not wider than `width`, broken at spaces, and inside a word only where it is too wide for a line. */
export const wrapText = (text: string, face: FontFace, size: number, width: number): string[] => {
  const fits: Fits = (line) => measureText(line, face, size) <= width;
  const parts = wordsOf(text).flatMap((word) => (fits(word) ? [word] : breakWord(word, fits)));
  return joinWhileFitting(parts, ' ', fits);
};

const blockOf = (paragraphs: readonly string[], { face, width }: TextRoom, size: number): TextBlock => {
  const lines = paragraphs
    .map((paragraph) => wrapText(paragraph, face, size, width))
    .flatMap((wrapped, paragraph) => wrapped.map((text) => ({ text, paragraph })))
    .map(({ text, paragraph }, i) => ({ text, paragraph, dy: size * (i * LINE_STEP + paragraph * PARAGRAPH_GAP) }));
  const last = lines.at(-1);
  return { face, size, lines, height: last === undefined ? 0 : last.dy + size * LINE_STEP };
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
const blockWithin = (paragraphs: readonly string[], room: TextRoom, size: number): TextBlock | undefined => {
  const { face, width, height, maxHeight, lines = Infinity } = room;
  if (paragraphs.flatMap(wordsOf).some((word) => measureText(word, face, size) > width)) return undefined;
  const block = blockOf(paragraphs, room, size);
  return block.height <= Math.min(height, maxHeight) && block.lines.length <= lines ? block : undefined;
};

/**
 * Set paragraphs as large as their room allows, down to the minimum size: no word is broken, and the height and
 * the number of lines are kept.
 * Where that is impossible, the text has the minimum size, takes the height it needs and breaks a word that is too
 * wide. Only a text that would pass `maxHeight` gets smaller still. No letter is ever left out.
 */
export const fitText = (paragraphs: readonly string[], room: TextRoom): TextBlock => {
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
  return texts.map((text) => blockOf([text], room, size));
};

/** Whether each of these texts can keep to its room without getting smaller than `minSize`. */
export const hasRoom = (texts: readonly string[], room: TextRoom): boolean =>
  texts.every((text) => blockWithin([text], room, room.minSize) !== undefined);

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
