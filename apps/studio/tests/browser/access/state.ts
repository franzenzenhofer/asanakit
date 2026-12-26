/** The vocabulary of the table of screens: what a line of it says. */

/** What a check calls that it does not like. One of axe has its name there, and the others are in `room.ts`. */
export interface Finding {
  readonly rule: string;
  /** The way to the element, from the nearest thing that has a name. */
  readonly at: string;
  readonly why: string;
  /** The line of the table that knows of it. */
  readonly exception?: Exception | undefined;
}

/** One rule that is switched off for one element. When the element obeys it again, the test asks for this line to go. */
export interface Exception {
  readonly rule: string;
  /** A selector. */
  readonly element: string;
  readonly reason: string;
  /** Left out where it is so on both. */
  readonly on?: 'phone' | 'laptop';
}

export interface ScreenState {
  /** What is on the screen, in the name of the test. */
  readonly name: string;
  /** Brings the tab there from an empty device, and waits until it is there. */
  readonly reach: () => Promise<unknown>;
  /** Left out where the state is there on both. */
  readonly only?: 'phone' | 'laptop';
  readonly exceptions?: readonly Exception[];
}

/** At least one, so that no page can be in the table without a screen. */
export type States = readonly [ScreenState, ...ScreenState[]];
