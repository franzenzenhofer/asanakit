import { ALL, shelfWords, YOURS, type Filters } from './filters.js';

/** "Twists, Level 3". Undefined as long as nothing is chosen. */
export const filterWords = ({ shelf, level }: Filters): string | undefined => {
  const words = [...(shelf === ALL ? [] : [shelf === YOURS ? 'Yours' : shelfWords(shelf)]), ...(level === ALL || shelf === YOURS ? [] : [`Level ${level}`])];
  return words.length === 0 ? undefined : words.join(', ');
};

/** Above what a search has found elsewhere. */
export const beyondWords = (where: string): string => `Not in ${where}, but among all asanas`;

export const NO_NAME = 'No asana of this name';

/** Asanas of the teacher that the search leaves out, because nobody can read them. */
export const damagedWords = (count: number): string =>
  `${count === 1 ? 'One of your own asanas is' : `${count} of your own asanas are`} damaged and cannot be searched. Home says more.`;
