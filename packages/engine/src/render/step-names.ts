/**
 * The names above the figures of a sheet, and the number of each step. A teacher reads across the cells, so the names of a
 * whole sheet have one size, and the numbers one place that no name reaches into.
 */
import type { ExpandedStep } from '../format/steps.js';
import { ITALIC, SEMIBOLD } from './font.js';
import { between, depthOf, FIRST_BASELINE, FOOT, movedDown, type PrintedText, SMALLEST_PRINT } from './sheet-text.js';
import { fitTexts, hasRoom, LINE_STEP, type TextBlock, type TextRoom } from './text.js';
import { measureText } from './text-width.js';

/** The cell of a sheet, and the greatest height its names may take. */
export interface NamesRoom {
  readonly width: number;
  /** How wide a line may be. The letters of a browser without the font can be wider, so cells that touch keep some room between them. */
  readonly lineWidth: number;
  readonly maxNames: number;
  /** The length of one millimetre of print. All sizes below are in millimetres of print. */
  readonly print: number;
}

export interface NamesShown {
  readonly sanskrit: boolean;
  readonly numbers: boolean;
  /** The letter of the side stands behind the name, where no words below the figure could have it. */
  readonly sideInTitle: boolean;
}

/** All texts are placed from the top of the cell. */
export interface StepNames {
  readonly number?: PrintedText;
  readonly names: readonly PrintedText[];
  readonly nameBand: number;
}

/** The space that no line breaks at. */
export const NO_BREAK = '\u00a0';

/** Left and right are always told apart by a letter, never by colour alone. */
export const SIDE_LETTER = { left: 'L', right: 'R', none: '' } as const satisfies Record<ExpandedStep['side'], string>;

/** Beside the name, because a letter at the edge of a cell would stand next to the number of its neighbour. */
export const titleOf = ({ label, side }: ExpandedStep, { sideInTitle }: Pick<NamesShown, 'sideInTitle'>): string =>
  (sideInTitle && side !== 'none' ? `${label}${NO_BREAK}(${SIDE_LETTER[side]})` : label);

/** The size of a short name, as a share of the width of a cell. */
const TITLE_SIZE = 0.099;

/** A name is never larger than the heading of the sheet. */
const LARGEST_TITLE = 6.5;

/** Names get smaller until the longest one of the sheet has no more lines than this. */
const TITLE_LINES = 2;

const NUMBER_SIZE = 3;
const NUMBER_LEFT = 1.2;
const NUMBER_BASELINE = 3.2;

/** The height of a number that has a line of its own, above the name. */
const NUMBER_LINE = 3.7;

/** Between a number and a name beside it. */
const NUMBER_GAP = 1.8;

/** In sizes of the title. */
const SANSKRIT_SIZE = 0.55;

/** From the last line of the title to the first of the Sanskrit name, in sizes of the Sanskrit name. */
const SANSKRIT_STEP = 1.5;

/** Of the greatest height for the names: what the Sanskrit name may take. The title has the rest. */
const SANSKRIT_SHARE = 0.25;

/** Where the titles of a sheet stand in their cells: the same in all of them. */
interface TitlePlace {
  readonly room: TextRoom;
  readonly top: number;
}

/** What a name loses on each side when a number stands beside it. It loses both, or it would not be in the middle. */
const numberCorner = (count: number, print: number): number => {
  const widest = Math.max(...Array.from({ length: count }, (_, i) => measureText(String(i + 1), SEMIBOLD, NUMBER_SIZE)));
  return (NUMBER_LEFT + widest + NUMBER_GAP) * print;
};

/** The names stand beside the numbers if all of them have room there in whole words, and otherwise below them. */
const placeTitles = (titles: readonly string[], { numbers, sanskrit }: NamesShown, { width, lineWidth, maxNames, print }: NamesRoom): TitlePlace => {
  const size = between(SMALLEST_PRINT, (width / print) * TITLE_SIZE, LARGEST_TITLE) * print;
  const below: TextRoom = {
    face: SEMIBOLD,
    size,
    minSize: SMALLEST_PRINT * print,
    width: lineWidth,
    lines: TITLE_LINES,
    height: Infinity,
    maxHeight: maxNames * (sanskrit ? 1 - SANSKRIT_SHARE : 1) - (NUMBER_LINE * print + size * (FIRST_BASELINE + FOOT - LINE_STEP)),
  };
  if (!numbers) return { room: below, top: 0 };
  const beside = { ...below, width: Math.min(below.width, width - 2 * numberCorner(titles.length, print)) };
  return hasRoom(titles, beside) ? { room: beside, top: 0 } : { room: below, top: NUMBER_LINE * print };
};

const setSanskrit = (steps: readonly ExpandedStep[], titleSize: number, { lineWidth, maxNames, print }: NamesRoom): TextBlock[] =>
  fitTexts(steps.map(({ pose }) => pose.sanskrit ?? ''), {
    face: ITALIC,
    size: Math.max(titleSize * SANSKRIT_SIZE, SMALLEST_PRINT * print),
    minSize: SMALLEST_PRINT * print,
    width: lineWidth,
    lines: 1,
    height: Infinity,
    maxHeight: maxNames * SANSKRIT_SHARE,
  });

const numberAt = (index: number, baseline: number, print: number): PrintedText => ({
  block: { face: SEMIBOLD, size: NUMBER_SIZE * print, lines: [{ text: String(index), paragraph: 0, dy: 0 }], height: NUMBER_SIZE * print * LINE_STEP, torn: false },
  at: [NUMBER_LEFT * print, baseline],
  tone: 'muted',
  anchor: 'start',
});

/** The names of all steps of a sheet, in their order. */
export const setNames = (steps: readonly ExpandedStep[], shown: NamesShown, room: NamesRoom): StepNames[] => {
  if (steps.length === 0) return [];
  const { width, print } = room;
  const labels = steps.map((step) => titleOf(step, shown));
  const place = placeTitles(labels, shown, room);
  const titles = fitTexts(labels, place.room);
  const size = titles[0]?.size ?? place.room.size;
  const sanskrit = shown.sanskrit ? setSanskrit(steps, size, room) : [];
  const baseline = place.top + size * FIRST_BASELINE;

  return titles.map((title, i): StepNames => {
    const name: PrintedText = { block: title, at: [width / 2, baseline], tone: 'color', anchor: 'middle' };
    const second = sanskrit[i];
    const names = second === undefined || second.lines.length === 0
      ? [name]
      : [name, movedDown({ ...name, block: second, tone: 'muted' }, depthOf(title) + second.size * SANSKRIT_STEP)];
    const [last] = names.slice(-1) as [PrintedText];
    const number = { number: numberAt(i + 1, place.top === 0 ? baseline : NUMBER_BASELINE * print, print) };
    return { ...(shown.numbers ? number : {}), names, nameBand: last.at[1] + depthOf(last.block) + size * FOOT };
  });
};
