/**
 * Where a text breaks into lines: at spaces, and inside a word only where it is too wide for a line. Every letter is
 * measured once and then only added up, so the work grows with the length of the text, also for a word without an end.
 */
import type { FontFace } from './font.js';
import { type Fits, fitsIn, unitsOf } from './text-width.js';

/** A letter and the accents that follow it stay together. */
const LETTERS = /\P{M}\p{M}*|\p{M}+/gu;

/** A no-break space is not in this list. */
const SPACES = /[ \t\r\n]+/;

/** Behind a hyphen that belongs to the word. */
const OWN_HYPHEN = /(?<=\p{L}-)(?=\p{L})/u;

/** Nearly every long Sanskrit name is a compound that ends in the word āsana, so it is broken there before anywhere else. */
const BEFORE_ASANA = /(?<=\p{L}{2})(?=[āa]sana)/giu;

/** So many letters stand before the word āsana at least. */
const LEAST_STEM = 2;

/** So many letters go to the next line at least: "Pārśvakoṇāsan-a" is no line. */
const LEAST_REST = 3;

const STARTS_WITH_LETTER = /^\p{L}/u;

/** The letters of a piece of a word, for tearing it. */
interface Letters {
  readonly texts: readonly string[];
  /** Whether it is a letter and no digit or sign: a hyphen stands only between two of those. */
  readonly isLetter: readonly boolean[];
  /** How wide all letters before this one are; one entry more than there are letters. */
  readonly before: readonly number[];
  /** Where the next word āsana begins, counted from this letter on. */
  readonly nextAsana: readonly number[];
}

/** A piece of a word that has no hyphen of its own inside. */
interface Piece {
  readonly text: string;
  readonly units: number;
  readonly letters: () => Letters;
}

interface Word {
  readonly text: string;
  readonly units: number;
  readonly pieces: readonly Piece[];
}

/** A text that is measured, for every size it may be set in. */
export interface MeasuredText {
  readonly words: readonly Word[];
  readonly space: number;
  readonly hyphen: number;
}

/** What stands on a line, or a part of it. */
interface Line {
  readonly text: string;
  readonly units: number;
}

const nextAsanas = (texts: readonly string[]): number[] => {
  const written = texts.map((text) => text.normalize('NFC'));
  const starts = new Set([...written.join('').matchAll(BEFORE_ASANA)].map(({ index }) => index));
  let offset = written.reduce((sum, { length }) => sum + length, 0);
  let next = Infinity;
  return written.reverse().map((text, i) => {
    offset -= text.length;
    if (starts.has(offset)) next = texts.length - 1 - i;
    return next;
  }).reverse();
};

const readLetters = (piece: string, face: FontFace): Letters => {
  const texts = piece.match(LETTERS) ?? [];
  const before = [0];
  for (const text of texts) before.push((before.at(-1) ?? 0) + unitsOf(text, face));
  return { texts, before, isLetter: texts.map((text) => STARTS_WITH_LETTER.test(text)), nextAsana: nextAsanas(texts) };
};

/** Few words are ever torn, and one that is may be torn in a hundred sizes. */
const once = <T>(make: () => T): (() => T) => {
  let made: T | undefined;
  return () => (made ??= make());
};

const readWord = (text: string, face: FontFace): Word => ({
  text,
  units: unitsOf(text, face),
  pieces: text.split(OWN_HYPHEN).map((piece) => ({ text: piece, units: unitsOf(piece, face), letters: once(() => readLetters(piece, face)) })),
});

export const measureWords = (text: string, face: FontFace): MeasuredText => ({
  words: text.split(SPACES).filter((word) => word !== '').map((word) => readWord(word, face)),
  space: unitsOf(' ', face),
  hyphen: unitsOf('-', face),
});

/** The letters from `start` to `end` as the end of a line: with a hyphen where the word is broken between two letters. */
const lineOf = ({ texts, isLetter, before }: Letters, [start, end]: readonly [number, number], hyphen: number): Line => {
  const text = texts.slice(start, end).join('');
  const units = (before[end] as number) - (before[start] as number);
  return isLetter[end - 1] === true && isLetter[end] === true ? { text: `${text}-`, units: units + hyphen } : { text, units };
};

/** Where the longest line ends that begins at `start` and fits, or behind its first letter where not even that fits. */
const longestEnd = ({ texts, isLetter, before }: Letters, start: number, hyphen: number, fits: Fits): number => {
  let longest = start + 1;
  for (let end = start + 2; end <= texts.length - LEAST_REST; end += 1) {
    const units = (before[end] as number) - (before[start] as number);
    if (!fits(units)) break;
    if (fits(isLetter[end - 1] === true && isLetter[end] === true ? units + hyphen : units)) longest = end;
  }
  return longest;
};

const endOfLine = (letters: Letters, start: number, hyphen: number, fits: Fits): number => {
  const { texts, before, nextAsana } = letters;
  const all = texts.length;
  if (fits((before[all] as number) - (before[start] as number))) return all;
  const asana = nextAsana[start + LEAST_STEM] ?? Infinity;
  if (asana < all && fits(lineOf(letters, [start, asana], hyphen).units)) return asana;
  return longestEnd(letters, start, hyphen, fits);
};

/** A piece of a word, torn until every part fits. */
const tearPiece = ({ text, units, letters: read }: Piece, hyphen: number, fits: Fits): Line[] => {
  if (fits(units)) return [{ text, units }];
  const letters = read();
  const lines: Line[] = [];
  for (let start = 0; start < letters.texts.length;) {
    const end = endOfLine(letters, start, hyphen, fits);
    lines.push(lineOf(letters, [start, end], hyphen));
    start = end;
  }
  return lines;
};

/** A word that is too wide on its own, in pieces that are not: after its hyphens, and torn only where that is not enough. */
const breakWord = ({ text, units, pieces }: Word, hyphen: number, fits: Fits): Line[] =>
  (fits(units) ? [{ text, units }] : pieces.flatMap((piece) => tearPiece(piece, hyphen, fits)));

/** Whether a word is too wide for a line and has no hyphen of its own where it could break. */
export const isTorn = ({ words }: MeasuredText, fits: Fits): boolean =>
  words.some(({ pieces }) => pieces.some(({ units }) => !fits(units)));

export const fitsWhole = ({ words }: MeasuredText, fits: Fits): boolean => words.every(({ units }) => fits(units));

/** As many words on each line as fit. Between two parts of one word there is no space. */
export const breakLines = ({ words, space, hyphen }: MeasuredText, fits: Fits): string[] => {
  const lines: string[] = [];
  let taken = 0;
  for (const word of words) {
    for (const [i, { text, units }] of breakWord(word, hyphen, fits).entries()) {
      const longer = taken + (i === 0 ? space : 0) + units;
      if (lines.length > 0 && fits(longer)) {
        lines.push(`${lines.pop() ?? ''}${i === 0 ? ' ' : ''}${text}`);
        taken = longer;
      } else {
        lines.push(text);
        taken = units;
      }
    }
  }
  return lines;
};

/** Lines that are not wider than `width`. */
export const wrapText = (text: string, face: FontFace, size: number, width: number): string[] =>
  breakLines(measureWords(text, face), fitsIn(size, width));
