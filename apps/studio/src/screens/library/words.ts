import { familyWords, type Filters } from './filters.js';

const filterWords = ({ family, level }: Filters): string =>
  [...(family === undefined ? [] : [familyWords(family)]), ...(level === undefined ? [] : [`Level ${level}`])].join(', ');

/** Why the index is empty. Give the filters only when they are the reason. */
export const nothingWords = (query: string, filters: Filters): string => {
  const what = query.trim() === '' ? 'No asana' : `Nothing called '${query.trim()}'`;
  const where = filterWords(filters);
  return `${what}${where === '' ? '' : ` in ${where}`}.`;
};

/** Asanas of the teacher that the search leaves out, because nobody can read them. */
export const damagedWords = (count: number): string =>
  `${count === 1 ? 'One of your own asanas is' : `${count} of your own asanas are`} damaged and cannot be searched. My work says more.`;
