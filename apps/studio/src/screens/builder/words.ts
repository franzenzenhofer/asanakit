/** Sentences of the builder. */
import type { Hold } from '../../engine/step-edits.js';
import { countWords } from '../words.js';

/** A section that came without a name is called by its place. */
export const sectionName = (name: string, index: number): string => (name.trim() === '' ? `Section ${index + 1}` : name);

export const removedWords = (name: string, steps: number): string =>
  (steps === 0 ? `'${name}' is removed.` : `'${name}' is removed with ${countWords(steps, 'step')}.`);

/** Steps that something is done to together, with the name of the first of them. */
export interface Group {
  readonly name: string;
  readonly count: number;
}

export const groupWords = ({ name, count }: Group): string => (count === 1 ? name : countWords(count, 'asana'));

export const removedStepsWords = (group: Group): string => (group.count === 1 ? removedWords(group.name, 0) : `${groupWords(group)} are removed.`);

export const duplicatedWords = (group: Group): string =>
  (group.count === 1 ? `There is a second '${group.name}' right after the first.` : `The copies of the ${groupWords(group)} stand right after them.`);

export const goingWords = (group: Group): string => `${groupWords(group)} ${group.count === 1 ? 'goes' : 'go'} to the end of the section.`;

interface NewPlace {
  readonly section: string;
  /** The index of the first of them. */
  readonly first: number;
  /** How many steps the section has now. */
  readonly of: number;
}

/** For somebody who cannot see where the steps have gone. */
export const placedWords = (group: Group, { section, first, of }: NewPlace): string => (group.count === 1
  ? `${group.name} is now in '${section}', at place ${first + 1} of ${of}.`
  : `${groupWords(group)} are now in '${section}', at places ${first + 1} to ${first + group.count} of ${of}.`);

export const addedWords = (name: string, section: string): string => `${name} is in '${section}'.`;

interface Swap {
  /** What the step was called. */
  readonly old: string;
  readonly now: string;
  /** Whether a side was asked for, and the new asana has none. */
  readonly losesSide: boolean;
}

export const swappedWords = ({ old, now, losesSide }: Swap): string =>
  `${now} is in the place of ${old}.${losesSide ? ' It has no left and right, so it is done once.' : ''}`;

export const roundsUnit = (repeat: number): string => (repeat === 1 ? 'round' : 'rounds');

export const holdUnit = (unit: Hold['unit']) => (amount: number): string => (amount === 1 ? unit.slice(0, -1) : unit);
