/** Sentences about the sheets that show an asana which has changed. */
import { countWords } from '../words.js';

/** An asana of My work was changed, or a copy of one that nobody can change is there now. */
export type Spreading = 'update' | 'swap';

export type SpreadChoice = 'all' | 'choose' | 'leave';

/** While the asana is being changed. */
export const usedWords = (sheets: number, spreading: Spreading): string => {
  const one = sheets === 1;
  if (spreading === 'update') return `Used in ${countWords(sheets, 'sheet')}. ${one ? 'It keeps' : 'They keep'} the drawing ${one ? 'it has' : 'they have'} until you update ${one ? 'it' : 'them'}.`;
  return `The original stays as it is, also in ${one ? 'the sheet that uses' : `the ${sheets} sheets that use`} it.`;
};

export const askTitle = (sheets: number): string => `Used in ${countWords(sheets, 'sheet')}`;

export const askWords = (name: string, sheets: number, spreading: Spreading): string => {
  if (spreading === 'update') return `'${name}' has changed. Update ${sheets === 1 ? 'the sheet' : 'the sheets'} too?`;
  return `The original stays as it is. Swap '${name}' into the ${sheets === 1 ? 'sheet that uses' : `${sheets} sheets that use`} the original?`;
};

const VERBS: Readonly<Record<Spreading, string>> = { update: 'Update', swap: 'Swap it into' };

/** A choice of one is a yes or a no. */
export const spreadChoices = (sheets: number, spreading: Spreading): readonly { readonly value: SpreadChoice; readonly label: string }[] => {
  if (sheets === 1) return [{ value: 'all', label: `${VERBS[spreading]} the sheet` }, { value: 'leave', label: 'Leave it' }];
  return [{ value: 'all', label: `${VERBS[spreading]} all` }, { value: 'choose', label: 'Choose' }, { value: 'leave', label: 'Leave them' }];
};

/** On the button that does it: what will happen, and to how many. */
export const goWords = (choice: SpreadChoice, sheets: number, spreading: Spreading): string =>
  (choice === 'leave' ? 'Leave as is' : `${VERBS[spreading]} ${countWords(sheets, 'sheet')}`);

export const spreadWords = (name: string, sheets: number): string => `'${name}' is in ${countWords(sheets, 'sheet')} now.`;

export const takenBackWords = (sheets: number): string => (sheets === 1 ? 'The sheet is as it was before.' : `The ${sheets} sheets are as they were before.`);
