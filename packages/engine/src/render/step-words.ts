/** The words around the figures of a sheet: the names above them, and below them what the teacher says about each step. */
import type { SheetSpec } from '../format/sheet.js';
import type { ExpandedStep } from '../format/steps.js';
import type { Breath } from '../format/vocabulary.js';
import { REGULAR } from './font.js';
import { between, BODY_PRINT, TEXT_WIDTH, depthOf, FIRST_BASELINE, FOOT, type PrintedText, SMALLEST_PRINT } from './sheet-text.js';
import { type NamesRoom, NO_BREAK, setNames, SIDE_LETTER, type StepNames } from './step-names.js';
import { fitText } from './text.js';

/** What is printed around the figures. A sheet says it in `print.show`. */
export type WordsShown = SheetSpec['print']['show'] & { readonly sideInTitle: boolean };

/** The cell of a sheet, and the greatest heights its names and its words may take. */
export interface WordsRoom extends NamesRoom {
  readonly maxWords: number;
}

/** The words are placed from the end of the figure. */
export interface StepWords extends StepNames {
  readonly words: readonly PrintedText[];
  readonly wordBand: number;
}

const BREATH_GLYPH = { inhale: '▲', exhale: '▼', hold: '■', free: '~' } as const satisfies Record<Breath, string>;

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

/** Between two facts: wider than between two words, and a line may break there. */
const FACT_SPACE = `${NO_BREAK} `;

/** How a step is practised, in one line. */
const factsOf = (step: ExpandedStep, show: WordsShown): string =>
  [
    show.breath && step.breath !== undefined ? BREATH_GLYPH[step.breath] : '',
    show.count ? holdOf(step) : '',
    show.side ? SIDE_LETTER[step.side] : '',
  ].filter((fact) => fact !== '').join(FACT_SPACE);

/** The size of the words, as a share of the width of a cell. */
const WORD_SIZE = 0.07;

interface Paragraph {
  readonly text: string;
  readonly tone: PrintedText['tone'];
}

/** The note is the word of the teacher for this step, so it is the darkest. */
const paragraphsOf = (step: ExpandedStep, show: WordsShown): Paragraph[] => {
  const cues = show.cues ? step.pose.cues : [];
  const all: Paragraph[] = [
    ...[factsOf(step, show), ...cues].map((text) => ({ text, tone: 'muted' as const })),
    { text: show.notes ? (step.note ?? '') : '', tone: 'color' },
  ];
  return all.filter(({ text }) => text.trim() !== '');
};

/** The share of their greatest height that words keep to by getting smaller. */
const WORDS_SHARE = 0.6;

const setWords = (step: ExpandedStep, show: WordsShown, { width, maxWords, print }: WordsRoom): Pick<StepWords, 'words' | 'wordBand'> => {
  const paragraphs = paragraphsOf(step, show);
  if (paragraphs.length === 0) return { words: [], wordBand: 0 };
  const block = fitText(paragraphs.map(({ text }) => text), {
    face: REGULAR,
    size: between(SMALLEST_PRINT, (width / print) * WORD_SIZE, BODY_PRINT) * print,
    minSize: SMALLEST_PRINT * print,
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

/** Everything that stands around the figures of these steps, in their order. */
export const stepWords = (steps: readonly ExpandedStep[], shown: WordsShown, room: WordsRoom): StepWords[] => {
  const names = setNames(steps, shown, room);
  return steps.map((step, i) => ({ ...(names[i] as StepNames), ...setWords(step, shown, room) }));
};
