/** A number of the tab Precise that a slider or the keys can turn, in degrees, and what it says in the words of anatomy. */

export interface Span {
  readonly min: number;
  readonly max: number;
}

export interface Dial<Key extends string> {
  readonly key: Key;
  readonly label: string;
  /** To a tenth of a degree. */
  readonly amount: number;
  /** What the slider covers. Without it there is only the number: the joint has no such movement. */
  readonly span?: Span;
  /** What can be typed. It is all that the format takes, because a teacher may mean it. */
  readonly limits: Span;
  /** The amount in words: "Flexion 80°". */
  readonly words: string;
  /** What else there is to know about it. */
  readonly note?: string;
  /** It cannot be turned now, and the note says why. */
  readonly isFixed?: boolean;
}

const HALF_TURN = 180;

export const TURN: Span = { min: -HALF_TURN, max: HALF_TURN };
export const FROM_LEVEL: Span = { min: -90, max: 90 };

export const tenth = (degrees: number): number => Math.round(degrees * 10) / 10;

/** A file may say 270 for a quarter turn to the other side, and no slider goes that far. */
export const withinHalfTurn = (degrees: number): number => {
  if (Math.abs(degrees) <= HALF_TURN) return tenth(degrees);
  const whole = HALF_TURN * 2;
  return tenth(((degrees + HALF_TURN) % whole + whole) % whole - HALF_TURN);
};

/** How far, whichever way: the way is said in words. */
export const degreeWords = (degrees: number): string => `${Math.abs(degrees)}°`;

interface Ways {
  readonly positive: string;
  readonly negative: string;
}

/** "20° to the left". At 0 there is a word of its own. */
export const wayWords = (degrees: number, atZero: string, { positive, negative }: Ways): string => {
  if (degrees === 0) return atZero;
  return `${degreeWords(degrees)} ${degrees > 0 ? positive : negative}`;
};
