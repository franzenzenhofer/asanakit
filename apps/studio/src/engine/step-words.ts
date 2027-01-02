/** How a step of a sheet is practised, in words: read aloud, and in the line beside its name. No other place makes them. */
import type { BodySide, Breath, ExpandedStep } from '@franzenzenhofer/asanakit-engine';

/** What a sheet says about one of its steps. */
export interface StepWords {
  /** As they are printed, counted from 1. A step on both sides has two figures on paper, so it has two numbers. */
  readonly numbers: readonly number[];
  /** Of the asana, or the one the sheet gives the step instead. */
  readonly name: string;
  /** In the order in which they are practised. None for an asana without sides. */
  readonly sides: readonly BodySide[];
  /** On each side. */
  readonly hold?: { readonly breaths: number } | { readonly seconds: number };
  readonly breath?: Breath;
  readonly note?: string;
}

export const BREATH_WORDS = {
  inhale: 'inhale', exhale: 'exhale', hold: 'hold the breath', free: 'breathe freely',
} as const satisfies Record<Breath, string>;

const SIDE_LETTERS = { right: 'R', left: 'L' } as const satisfies Record<BodySide, string>;

const amount = (count: number, unit: string): string => `${count} ${unit}${count === 1 ? '' : 's'}`;

const MINUTE = 60;

/** Nobody says "300 seconds", and nobody says "1 minute 30 seconds" for 90. */
const timeWords = (seconds: number): string => {
  const [minutes, rest] = [Math.floor(seconds / MINUTE), seconds % MINUTE];
  if (rest === 0) return amount(minutes, 'minute');
  return seconds < 2 * MINUTE ? amount(seconds, 'second') : `${amount(minutes, 'minute')} ${amount(rest, 'second')}`;
};

const holdWords = ({ hold }: StepWords): string[] => {
  if (hold === undefined) return [];
  return ['breaths' in hold ? amount(hold.breaths, 'breath') : timeWords(hold.seconds)];
};

const breathWords = ({ breath }: StepWords): string[] => (breath === undefined ? [] : [BREATH_WORDS[breath]]);

export const sideWords = (sides: readonly BodySide[]): string[] => {
  if (sides.length === 0) return [];
  return [sides.length === 1 ? `${sides.join()} side` : sides.join(' then ')];
};

const capital = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

export const sentence = (parts: readonly string[]): string => `${capital(parts.join(', '))}.`;

/** How it is practised, in whole words: the sides in their order, how long on each, and the breath. */
const practiceParts = (step: StepWords): string[] => {
  const hold = holdWords(step).map((words) => (step.sides.length > 1 ? `${words} each` : words));
  return [...sideWords(step.sides), ...hold, ...breathWords(step)];
};

/** For a page with room for words: "Right then left, 5 breaths each, inhale". */
export const readWords = (step: StepWords): string => capital(practiceParts(step).join(', '));

/** The whole step, for somebody who hears it. `view` says from where its figure is seen, when it has one. */
export const spokenStep = (step: StepWords, view?: string): string => {
  const { numbers, name, note } = step;
  const said = sentence([
    `step${numbers.length === 1 ? '' : 's'} ${numbers.join(' and ')}`, name, ...(view === undefined ? [] : [view]), ...practiceParts(step),
  ]);
  return note === undefined ? said : `${said} ${note}`;
};

/** The same facts for somebody who sees the figure, its number and its name: "R + L, 5 breaths, exhale". */
export const practiceWords = (step: StepWords): string => {
  const sides = step.sides.map((side) => SIDE_LETTERS[side]).join(' + ');
  return capital([...(sides === '' ? [] : [sides]), ...holdWords(step), ...breathWords(step)].join(', '));
};

/** How often a section is practised, when it is more than once. */
export const roundsWords = (repeat: number): string | undefined => (repeat === 1 ? undefined : amount(repeat, 'round'));

/** One breath is what a step has when nobody says anything, so it is not said, as on paper. */
const holdOf = ({ count, seconds }: ExpandedStep): Pick<StepWords, 'hold'> => {
  if (seconds !== undefined) return { hold: { seconds } };
  return count === undefined || count === 1 ? {} : { hold: { breaths: count } };
};

/** What the sheet says about the step that these figures show, one for each side. `first` is the number of the first one. */
export const stepWordsOf = (figures: readonly ExpandedStep[], first: number): StepWords => {
  const [figure] = figures;
  if (figure === undefined) throw new Error('a step without a figure');
  const { label, breath, note } = figure;
  return {
    numbers: figures.map((_, index) => first + index),
    name: label,
    sides: figures.flatMap(({ side }) => (side === 'none' ? [] : [side])),
    ...holdOf(figure),
    ...(breath === undefined ? {} : { breath }),
    ...(note === undefined ? {} : { note }),
  };
};
