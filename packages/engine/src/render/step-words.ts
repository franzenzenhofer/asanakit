/** The words of one step on paper: its names above the figure, and below it what the teacher says about it. */
import type { SheetSpec } from '../format/sheet.js';
import type { ExpandedStep } from '../format/steps.js';
import type { Breath } from '../format/vocabulary.js';
import { ITALIC, REGULAR, SEMIBOLD } from './font.js';
import { BODY_PRINT, depthOf, type PrintedText, SMALLEST_PRINT } from './sheet-text.js';
import { fitText, LINE_STEP } from './text.js';

type Show = SheetSpec['print']['show'];

/** The cell of a sheet and the greatest height its words may take, in mm. */
export interface WordsRoom {
  readonly width: number;
  readonly maxNames: number;
  readonly maxWords: number;
}

/** A text of `names` is placed from the top of the cell, one of `words` from the end of its figure. */
export interface StepWords {
  readonly names: readonly PrintedText[];
  readonly nameBand: number;
  readonly words: readonly PrintedText[];
  readonly wordBand: number;
}

const BREATH_GLYPH = { inhale: '▲', exhale: '▼', hold: '■', free: '~' } as const satisfies Record<Breath, string>;

/** The space inside a number and its unit: a line never breaks there. */
export const NO_BREAK = '\u00a0';

const timeOf = (seconds: number): string => {
  const [minutes, rest] = [Math.floor(seconds / 60), seconds % 60];
  if (minutes === 0) return `${rest}${NO_BREAK}s`;
  return `${minutes}${rest === 0 ? '' : `:${String(rest).padStart(2, '0')}`}${NO_BREAK}min`;
};

/** One breath is what a step has when nobody says anything, so it is not printed. */
const holdOf = ({ count = 1, seconds }: ExpandedStep): string => {
  if (seconds !== undefined) return timeOf(seconds);
  return count === 1 ? '' : `${count}${NO_BREAK}breaths`;
};

/** Left and right are always told apart by a letter, never by colour alone. */
export const SIDE_LETTER = { left: 'L', right: 'R', none: '' } as const satisfies Record<ExpandedStep['side'], string>;

/** Between two facts: wider than between two words, and a line may break there. */
const FACT_SPACE = `${NO_BREAK} `;

/** How a step is practised, in one line. */
const factsOf = (step: ExpandedStep, show: Show): string =>
  [
    show.breath && step.breath !== undefined ? BREATH_GLYPH[step.breath] : '',
    show.count ? holdOf(step) : '',
    show.side ? SIDE_LETTER[step.side] : '',
  ].filter((fact) => fact !== '').join(FACT_SPACE);

const between = (least: number, value: number, most: number): number => Math.min(Math.max(value, least), most);

/** Sizes of print, as shares of the width of a cell. */
const TITLE_SIZE = 0.099;
const WORD_SIZE = 0.07;

/** A name is never larger than the heading of the sheet. */
const LARGEST_TITLE = 6.5;

/** A name gets smaller down to this share of its size before it takes a second line. */
const SMALLEST_SHARE = 0.6;

/** The number of a step stands in the top left corner, so a title leaves the corners free. */
const TITLE_WIDTH = 0.74;

/** Leaves room for the letters of a browser that does not have the font: they can be wider. */
const TEXT_WIDTH = 0.92;

/** In sizes of the text they belong to. */
const FIRST_BASELINE = 1.15;
const SANSKRIT_SIZE = 0.55;
const SANSKRIT_STEP = 1.5;
const FOOT = 0.5;

/** Of the greatest height for the names: what the Sanskrit name may take. The title has the rest. */
const SANSKRIT_SHARE = 0.25;

const setNames = ({ label, pose }: ExpandedStep, { sanskrit }: Show, { width, maxNames }: WordsRoom): Pick<StepWords, 'names' | 'nameBand'> => {
  const size = between(SMALLEST_PRINT, width * TITLE_SIZE, LARGEST_TITLE);
  const below = Math.max(size * SANSKRIT_SIZE, SMALLEST_PRINT);
  const maxTitle = maxNames * (1 - SANSKRIT_SHARE) - size * (FIRST_BASELINE + FOOT) - below * SANSKRIT_STEP;
  const lineRoom = (normal: number, maxHeight: number): { size: number; minSize: number; height: number; maxHeight: number } =>
    ({ size: normal, minSize: Math.max(normal * SMALLEST_SHARE, SMALLEST_PRINT), height: normal * LINE_STEP, maxHeight });
  const title = fitText([label], { face: SEMIBOLD, width: width * TITLE_WIDTH, ...lineRoom(size, maxTitle) });
  const titleEnd = size * FIRST_BASELINE + depthOf(title);
  const names: PrintedText[] = [{ block: title, at: [width / 2, size * FIRST_BASELINE], tone: 'color', anchor: 'middle' }];
  if (!sanskrit || pose.sanskrit === undefined) return { names, nameBand: titleEnd + size * FOOT };

  const start = titleEnd + below * SANSKRIT_STEP;
  const block = fitText([pose.sanskrit], { face: ITALIC, width: width * TEXT_WIDTH, ...lineRoom(below, maxNames * SANSKRIT_SHARE) });
  return {
    names: [...names, { block, at: [width / 2, start], tone: 'muted', anchor: 'middle' }],
    nameBand: start + depthOf(block) + size * FOOT,
  };
};

interface Paragraph {
  readonly text: string;
  readonly tone: PrintedText['tone'];
}

/** The note is the word of the teacher for this step, so it is the darkest. */
const paragraphsOf = (step: ExpandedStep, show: Show): Paragraph[] => {
  const cues = show.cues ? step.pose.cues : [];
  const all: Paragraph[] = [
    ...[factsOf(step, show), ...cues].map((text) => ({ text, tone: 'muted' as const })),
    { text: show.notes ? (step.note ?? '') : '', tone: 'color' },
  ];
  return all.filter(({ text }) => text.trim() !== '');
};

/** The share of their greatest height that words keep to by getting smaller. */
const WORDS_SHARE = 0.6;

const setWords = (step: ExpandedStep, show: Show, { width, maxWords }: WordsRoom): Pick<StepWords, 'words' | 'wordBand'> => {
  const paragraphs = paragraphsOf(step, show);
  if (paragraphs.length === 0) return { words: [], wordBand: 0 };
  const block = fitText(paragraphs.map(({ text }) => text), {
    face: REGULAR,
    size: between(SMALLEST_PRINT, width * WORD_SIZE, BODY_PRINT),
    minSize: SMALLEST_PRINT,
    width: width * TEXT_WIDTH,
    height: maxWords * WORDS_SHARE,
    maxHeight: maxWords,
  });
  const words = paragraphs.map(({ tone }, i): PrintedText => ({
    block: { ...block, lines: block.lines.filter(({ paragraph }) => paragraph === i) },
    at: [width / 2, block.size * FIRST_BASELINE],
    tone,
    anchor: 'middle',
  }));
  return { words, wordBand: depthOf(block) + block.size * (FIRST_BASELINE + FOOT) };
};

export const stepWords = (step: ExpandedStep, show: Show, room: WordsRoom): StepWords =>
  ({ ...setNames(step, show, room), ...setWords(step, show, room) });
