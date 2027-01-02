/** Sentences about what a Save does and has done. */
import type { NamedSheet, SavePlan } from '../../remix/save.js';
import type { SaveRow, SaveSheet } from '../../remix/save-list.js';
import { nameInSentence } from '../../remix/copy.js';
import { isGeneral } from '../../remix/general.js';
import type { StoreFault } from '../../store/faults.js';
import { versionWords } from '../origin/words.js';
import { faultWords, stepsWords } from '../words.js';

const listed = (sheets: readonly NamedSheet[]): string =>
  `${sheets.slice(0, 1).map(({ name }) => nameInSentence(name)).join('')}${sheets.length > 1 ? ` and ${sheets.length - 1} more` : ''}`;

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
  if (does === 'adds' || does === 'brings') return undefined;
  const where = stepsWords(numbers);
  return `${does === 'shows' ? capital(where) : `Replaces ${name}, ${where}`}${hasNote ? ', with your note' : ''}`;
};

/** Nobody puts General in order, so the steps there say nothing. */
const generalWords = (row: SaveRow): string | undefined => {
  if (row.does !== 'shows') return rowWords(row);
  return row.hasNote ? 'With your note' : undefined;
};

/** Below the name of a sheet with one row. A copy of a series says that it is made. */
export const sheetWords = ({ id, was, rows }: SaveSheet): string | undefined => {
  const isCollection = isGeneral({ kind: 'sheet', id });
  const [words] = rows.map(isCollection ? generalWords : rowWords);
  if (was !== undefined || isCollection) return words;
  return `Makes your copy of the series${words === undefined ? '' : `. ${words}`}`;
};

/** Said only where another sheet of the list has the same name: when this one was changed. */
export const twinWords = ({ id, name, was }: SaveSheet, sheets: readonly SaveSheet[], now: Date): string | undefined =>
  (was !== undefined && sheets.some((other) => other.id !== id && other.name === name) ? versionWords(was.changedAt, now) : undefined);

export const NAME_IT = 'Type a name for the new sheet.';

/** Nothing was written. Where a sheet was changed elsewhere, the list has been read again by now. */
export const notSavedWords = (fault: StoreFault): string =>
  `${faultWords(fault)}${fault.code === 'changed-elsewhere' || fault.code === 'gone' ? ' The list shows it as it is now, and your ticks are still there.' : ''}`;
