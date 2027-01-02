/** Sentences about what a Save does and has done. */
import type { NamedSheet, SavePlan } from '../../remix/save.js';
import type { SaveRow } from '../../remix/save-list.js';
import { stepsWords } from '../words.js';

const listed = (sheets: readonly NamedSheet[]): string =>
  `${sheets.slice(0, 1).map(({ name }) => name).join('')}${sheets.length > 1 ? ` and ${sheets.length - 1} more` : ''}`;

/** One tap shows no list, so it says what is not in the sheet any more. */
export const replacedWords = (names: readonly string[]): string =>
  (names.length === 0 ? '' : ` It takes the place of ${[...new Set(names)].join(' and ')} there.`);

const KEPT = 'Saved under Asanas, Your variations.';

/** "Saved to General.", or where it went, and where it went out. */
export const savedWords = ({ into, outOf }: Pick<SavePlan, 'into' | 'outOf'>): string => {
  const words = [...(into.length === 0 ? [] : [`Saved to ${listed(into)}.`]), ...(outOf.length === 0 ? [] : [`Taken out of ${listed(outOf)}.`])];
  return words.length === 0 ? KEPT : words.join(' ');
};

export const UNDONE = 'Undone. Everything is as it was before.';

const capital = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** Below the name of a sheet, or in place of it where a sheet has several rows. Undefined when the asana only comes to its end. */
export const rowWords = ({ does, name, numbers, hasNote }: SaveRow): string | undefined => {
  if (does === 'adds') return undefined;
  const where = stepsWords(numbers);
  return `${does === 'shows' ? capital(where) : `Replaces ${name}, ${where}`}${hasNote ? ', with your note' : ''}`;
};
