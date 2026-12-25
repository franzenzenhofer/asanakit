import { isMap } from './extensions.js';
import type { Allowed } from './problem.js';

/* Words for what is allowed and for what was found. The sentences around them are in problem-message.ts. */

/** A list up to this length is always shown. A longer one only when there is no word to suggest. */
const SHORT_LIST = 8;

/** Enough of a text to find it again. */
const MOST_LETTERS = 60;

const COUNTS: Readonly<Record<number, string>> = { 2: 'two', 3: 'three' };

export const quoted = (text: string): string => JSON.stringify(text.length > MOST_LETTERS ? `${text.slice(0, MOST_LETTERS)}...` : text);

export const either = (words: readonly string[]): string => words.join(' or ');

/** Bones and landmarks come in pairs. Named once for both sides, all of them can be read at a glance. */
const listed = (words: readonly string[]): string => {
  const isPaired = (word: string): boolean => /[LR]$/.test(word) && ['L', 'R'].every((side) => words.includes(word.slice(0, -1) + side));
  const pairs = words.filter((word) => isPaired(word) && word.endsWith('L')).map((word) => word.slice(0, -1));
  const single = words.filter((word) => !isPaired(word)).join(', ');
  if (pairs.length === 0) return single;
  return `${single === '' ? '' : `${single}, and `}with L or R at the end ${pairs.join(', ')}`;
};

const limitWords = (min?: number, max?: number): string => {
  if (min === undefined) return max === undefined ? '' : ` of ${max} or less`;
  return max === undefined ? ` of ${min} or more` : ` from ${min} to ${max}`;
};

const numberWords = ({ whole, min, max }: Extract<Allowed, { what: 'number' }>): string =>
  (whole ? 'a whole number' : 'a number') + limitWords(min, max);

const textWords = ({ mayBeEmpty }: Extract<Allowed, { what: 'text' }>): string => (mayBeEmpty ? 'text' : 'text that is not empty');

const wordOf = (words: readonly string[]): string => (words.length === 1 ? quoted(words.join()) : `one of these words: ${listed(words)}`);

const listWords = ({ of, count }: Extract<Allowed, { what: 'list' }>): string =>
  (count === undefined ? 'a list' : `a list of ${COUNTS[count] ?? count}, each ${allowedWords(of)}`);

type WordsFor = { readonly [What in Allowed['what']]: (allowed: Extract<Allowed, { readonly what: What }>) => string };

const WORDS: WordsFor = {
  number: numberWords,
  text: textWords,
  id: () => 'an id such as "tree-pose"',
  hash: () => '"sha256:" and 64 digits from 0 to f',
  date: () => 'a date such as 2026-12-25',
  'true-or-false': () => 'true or false',
  words: ({ words }) => wordOf(words),
  list: listWords,
  numbers: ({ count }) => `a list of ${COUNTS[count] ?? count} numbers`,
  map: ({ keys }) => `a map with keys from ${listed(keys)}`,
  'typed-map': ({ types }) => `a map with a type, such as { type: ${types[0]} }; types: ${types.join(', ')}`,
  either: ({ options }) => either(options.map(allowedWords)),
};

export const allowedWords = (allowed: Allowed): string => {
  // The table is typed by what is allowed; the compiler cannot follow that through an index.
  const words = WORDS[allowed.what] as (allowed: Allowed) => string;
  return words(allowed);
};

const receivedWords = (value: unknown): string => {
  if (typeof value === 'string') return `the text ${quoted(value)}`;
  if (Array.isArray(value)) return 'a list';
  return isMap(value) ? 'a map' : String(value);
};

const isText = ({ what }: Allowed): boolean => what === 'text' || what === 'id' || what === 'hash';

/** What YAML makes of a text without quotes. Its author sees a text and does not know what we got. */
const quoteHint = (received: unknown): string => {
  if (received === null) return '. A text that starts with # needs quotes';
  if (isMap(received)) return '. A text with a colon and a space in it needs quotes';
  const isBare = typeof received === 'number' || typeof received === 'boolean';
  return isBare ? `. Put it in quotes: "${received}"` : '';
};

/** A value of the wrong sort, and what to do about it. */
export const wrongType = (received: unknown, allowed: Allowed): string => {
  const problem = received === null
    ? `there is no value; this must be ${allowedWords(allowed)}`
    : `this must be ${allowedWords(allowed)}, not ${receivedWords(received)}`;
  if (isText(allowed)) return problem + quoteHint(received);
  // One entry without its brackets.
  const isEntry = typeof received === 'string' && allowed.what === 'list' && allowed.count === undefined && ['text', 'words'].includes(allowed.of.what);
  return isEntry ? `${problem}. Write [${received}]` : problem;
};

/** What to write instead: the likely words, or all that are allowed. */
export const choice = (words: readonly string[], nearest: readonly string[]): string => {
  if (nearest.length === 0) return `; allowed: ${listed(words)}`;
  const question = `; did you mean ${either(nearest.map(quoted))}?`;
  return words.length > SHORT_LIST ? question : `${question} Allowed: ${listed(words)}`;
};

export const unknownWord = (received: string, words: readonly string[], nearest: readonly string[]): string =>
  (words.length === 1 ? `this must be ${quoted(words.join())}, not ${quoted(received)}` : `there is no ${quoted(received)} here${choice(words, nearest)}`);
