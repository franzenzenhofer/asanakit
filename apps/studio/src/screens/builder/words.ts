/** Sentences of the builder. */
import type { Hold } from '../../engine/step-edits.js';
import { countWords, listWords } from '../words.js';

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

/** `start`: from a sheet of the Library, all of it unless somebody takes something out. */
export type InsertPurpose = 'insert' | 'start';

export const INSERT_TITLES: Readonly<Record<InsertPurpose, string>> = { insert: 'Insert from a sheet', start: 'Start from a ready sheet' };

interface Inserted {
  /** The names of the sections, as the sheet has them now. */
  readonly sections: readonly string[];
  /** The name of the sheet they come from. */
  readonly from: string;
}

export const insertedWords = ({ sections, from }: Inserted): string =>
  `${listWords(sections)} ${sections.length === 1 ? 'is' : 'are'} now in this sheet, from '${from}'.`;

export const tickedWords = ({ sections, steps }: { readonly sections: number; readonly steps: number }): string =>
  (sections === 0 ? 'Tick what you want to insert.' : `${countWords(sections, 'section')} with ${countWords(steps, 'asana')} chosen.`);

/** Where sections can go. The value is the index that the first of them has then. */
export const placeChoices = (names: readonly string[]): readonly { readonly value: string; readonly label: string }[] =>
  [{ value: '0', label: 'At the beginning' }, ...names.map((name, index) => ({ value: String(index + 1), label: `After ${sectionName(name, index)}` }))];

export const notInsertedWords = (from: string): string =>
  `Nothing was inserted. This sheet has another drawing of an asana, and the one that '${from}' shows could not be loaded. Check the connection and try again.`;

export const roundsUnit = (repeat: number): string => (repeat === 1 ? 'round' : 'rounds');

export const holdUnit = (unit: Hold['unit']) => (amount: number): string => (amount === 1 ? unit.slice(0, -1) : unit);
