import type { ContentHash } from './hash.js';
import type { Fault, Path, Place, ProblemCode, SyntaxReason } from './problem.js';
import { RELATION_IDS } from './relations.js';
import { allowedWords, choice, either, quoted, unknownWord, wrongType } from './problem-words.js';

/** What the reader and the writer say about a misspelled key. */
export const NO_SUCH_KEY = 'the format has no such key';

const homeWords = (path: Path): string => (path.length === 0 ? 'at the top of the document' : `in "${path.join('.')}"`);

const unknownKey = ({ received, allowed, nearest, belongs }: Extract<Fault, { code: 'unknown-key' }>): string => {
  if (belongs.length > 0) return `${NO_SUCH_KEY} here; it belongs ${either(belongs.map(homeWords))}`;
  // `{ flex:40 }` is one key named "flex:40".
  const colon = received.includes(':') ? '; a colon needs a space after it' : '';
  return `${NO_SUCH_KEY}${colon}${choice(allowed.words, nearest)}`;
};

const whatIs = ({ path, document }: Place): string => {
  if (path.length > 1) return 'pose';
  return document === undefined ? 'file' : 'document';
};

const wrongVersion = (found: unknown, allowed: number, place: Place): string => {
  const what = whatIs(place);
  const reads = `this asanakit reads format ${allowed}`;
  if (found === undefined || found === null) return `this ${what} does not say which format it is; ${reads}`;
  // JSON has no word for NaN.
  return `this ${what} is format ${typeof found === 'number' ? String(found) : JSON.stringify(found)}, ${reads}`;
};

const SYNTAX: Readonly<Record<SyntaxReason, string>> = {
  tab: 'a tab cannot indent a line; use spaces',
  indent: 'the indentation breaks here, or a [ or { before this place is not closed; put the keys of one map in one column, and a text with # in it in quotes',
  'nested-key': 'a key cannot start inside a value; put a text with a colon and a space in quotes, and do not indent the next line further than this one',
  'no-colon': 'a key and its value need a colon and a space between them, on one line',
  'not-closed': 'a bracket or a comma is missing before this place',
  'open-quote': 'the quote that opens here is never closed',
  'no-comma': 'a comma is missing between two entries in { } or [ ]',
  'first-letter': 'a text cannot start with this character; put the text in quotes',
  leftover: 'this does not belong to what stands before it; put a text with quotes or brackets in it in quotes, and look for a bracket or comma too many',
  escape: 'a backslash in double quotes starts a special character; write two of them, or use single quotes',
  other: 'this is no YAML; put the text in quotes',
};

const muscleTwice = ({ muscle, entry, first }: Extract<Fault, { code: 'muscle-twice' }>): string => {
  if (entry === first) return `${quoted(entry)} is in this list already; keep one of them`;
  if (entry !== muscle && first !== muscle) return `${quoted(first)} and ${quoted(entry)} are both sides; write ${quoted(muscle)} in place of the two`;
  return `${quoted(muscle)} means both sides, so ${quoted(entry === muscle ? first : entry)} cannot stand beside it; keep one of them`;
};

const notOneRelation = ({ found }: Extract<Fault, { code: 'not-one-relation' }>): string =>
  (found.length === 0
    ? `an entry needs one relation: ${RELATION_IDS.join(', ')}`
    : `${found.map(quoted).join(' and ')} are ${found.length === 2 ? 'two' : found.length} relations; give each an entry of its own`);

const notInSheet = ({ received, nearest }: Extract<Fault, { code: 'pose-not-in-sheet' }>): string =>
  `the list "poses" of this sheet has no ${quoted(received)}; ${nearest.length === 0 ? 'every pose of a step must be there' : `did you mean ${either(nearest.map(quoted))}?`}`;

const named = ({ kind, id }: { readonly kind: string; readonly id: string }): string => `${kind} ${quoted(id)}`;

const baseNotInFile = ({ base, hash }: Extract<Fault, { code: 'base-not-in-file' }>): string =>
  (hash === undefined
    ? `a variation in a backup must say with a hash which exact "${base}" it was made from`
    : `the "${base}" this was made from is not in this file, and a backup must hold it in exactly that version`);

const hashWords = (id: string, found: ContentHash | undefined): string =>
  (found === undefined ? `give "${id}" its hash` : `for "${id}" as it is now, add hash: ${found}`);

const tooManyPages = ({ wanted, needed, columns }: Extract<Fault, { code: 'too-many-pages' }>): string =>
  `this sheet does not fit on ${wanted} ${wanted === 1 ? 'page' : 'pages'}; it needs ${needed}, with ${columns} figures in a row. `
  + `Print fewer words, take steps out, or allow ${needed} pages`;

type Sentences = { readonly [Code in ProblemCode]: (fault: Extract<Fault, { readonly code: Code }>, place: Place) => string };

/** The sentence about each fault, made from its data alone. */
const SENTENCES: Sentences = {
  'not-utf-8': () => 'this character is not UTF-8; save the file again as UTF-8',
  'yaml-syntax': (fault) => SYNTAX[fault.reason],
  'yaml-version': (fault) => `the file says it is YAML ${fault.received}; a document is YAML 1.2`,
  'several-documents': () => 'another document starts here, and only one can be read; for a file with several, each after a line "---", there is readBundle',
  'end-mark': () => 'a line "..." ends no document in a file with several; take it out, a line "---" starts the next one',
  'empty-text': () => 'the text is empty',
  'no-map': () => 'a document is a map of keys and values, and this is none',
  anchor: () => 'anchors (&name) are not allowed',
  alias: () => 'aliases (*name) are not allowed; write the value itself',
  tag: () => 'tags (!name) are not allowed',
  'merge-key': () => 'merge keys (<<) are not allowed; write the entries themselves',
  'half-character': () => 'this holds one half of a character, which no file can keep; write the character itself',
  'key-no-word': () => 'a key must be a word, not a list or a map',
  'key-forbidden': () => 'this key is not allowed',
  'key-twice': (fault) => `this key is given twice, first on line ${fault.firstLine}; keep one of them`,
  'wrong-version': (fault, place) => wrongVersion(fault.received, fault.allowed, place),
  'wrong-kind': (fault) => `this is a ${fault.received}, and a ${fault.wanted.join(' or a ')} is needed here`,
  'unknown-key': (fault) => unknownKey(fault),
  missing: (fault) => `this is missing; it must be ${allowedWords(fault.allowed)}`,
  'wrong-type': (fault) => wrongType(fault.received, fault.allowed),
  'unknown-word': (fault) => unknownWord(fault.received, fault.allowed.words, fault.nearest),
  'out-of-range': (fault) => `this must be ${allowedWords(fault.allowed)}, not ${fault.received}`,
  'not-whole': (fault) => `this must be ${allowedWords(fault.allowed)}, not ${fault.received}`,
  'not-finite': () => 'every number must be finite',
  'no-text': () => 'this text is empty; write at least one letter',
  'character-forbidden': (fault) => `this text holds the character ${fault.character}, which nobody can see and no picture can hold; take it out`,
  'not-an-id': (fault) => `${quoted(fault.received)} is no id; use small letters, digits and single hyphens between them${fault.nearest.length === 0 ? '' : `, such as ${either(fault.nearest.map(quoted))}`}`,
  'not-a-hash': (fault) => `${quoted(fault.received)} is no hash; it must be "sha256:" and 64 digits from 0 to f, in small letters`,
  'not-a-date': (fault) => `${quoted(fault.received)} is no date; write year, month and day of a day that exists, such as 2026-12-25`,
  'wrong-length': (fault) => `this must be ${allowedWords(fault.allowed)}, and it has ${fault.received}`,
  'joint-and-aim': (fault) => `"${fault.bone}" is given in both "joints" and "aim". The direction would win and the joint value would do nothing, so give one or the other.`,
  'azimuth-at-pole': (fault) => `"${fault.bone}" points straight ${fault.elevation > 0 ? 'up' : 'down'} (elevation ${fault.elevation}), so its azimuth of ${fault.azimuth} does nothing and is discarded. Set azimuth to 0 and use "twist" to say which way it faces.`,
  'axis-twice': (fault) => `"${fault.names[0]}" and "${fault.names[1]}" name the same axis; give one or the other`,
  'muscle-twice': (fault) => muscleTwice(fault),
  'not-one-relation': (fault) => notOneRelation(fault),
  'limit-of-another': (fault) => `"${fault.relation}" has no "${fault.received}"; ${fault.limit === undefined ? 'it takes no limit' : `its limit is "${fault.limit}"`}`,
  'landmark-twice': (fault) => `"${fault.landmark}" stands here twice; a relation is between two different landmarks`,
  'twist-of-zero': () => 'a twist of 0 has no side; give at least so many degrees, positive to the figure\'s left and negative to its right',
  'pose-not-in-sheet': (fault) => notInSheet(fault),
  'pose-twice': (fault) => `the id ${quoted(fault.pose)} is in this list already, and every id can be there once`,
  'count-and-seconds': () => 'a step is held for a number of breaths, "count", or for a time, "seconds"; give one or the other',
  'too-many-pages': (fault) => tooManyPages(fault),
  'item-twice': (fault) => `the ${named(fault)} is in this list already, and it can be there once`,
  'header-not-first': (fault) => `a ${fault.kind} must be the first document of its file`,
  'document-twice': (fault) => `the ${named(fault)} is in this file already, as document ${fault.first}; keep one of them`,
  'document-missing': (fault) => `the ${named(fault)} is not in this file`,
  'document-changed': (fault) => `the ${named(fault)} in this file is not the one that was put in: its hash is ${fault.found}`,
  'which-version': (fault) => `there are several versions of the ${named(fault)} here; say which one is meant with its hash`,
  'document-not-listed': (fault) => `the ${named(fault)} is not in the list "items" at the start of the file`,
  'base-not-in-file': (fault) => baseNotInFile(fault),
  'pose-not-carried': (fault) => `this sheet names "${fault.pose}" and does not carry it; put the poses in with resolveSheet first`,
  'unknown-pose': (fault) => `there is no pose with the id ${quoted(fault.pose)}`,
  'pose-not-pinned': (fault) => `outside a library a sheet must say which exact pose it means; ${hashWords(fault.pose, fault.found)}`,
  'pose-changed': (fault) => `the pose "${fault.pose}" has changed since this sheet was made; if the sheet should show it as it is now, write its new hash: ${fault.found}`,
  'pose-without-side': (fault) => `"${fault.pose}" does not say which side it shows, so a step cannot ask for one; write "shows: left" or "shows: right" into the pose, or take "side" out of the step if the pose is the same on both sides`,
  'unknown-counterpose': (fault) => `no pose of the library in use has the id ${quoted(fault.pose)}`,
  'base-needed': () => 'this pose is a variation: it says only what differs from its base, and here a whole pose is needed',
  'unknown-base': (fault) => `there is no pose with the id ${quoted(fault.base)}, so this variation has no base`,
  'base-is-variation': (fault) => `"${fault.base}" is a variation itself; extend its base "${fault.itsBase}" and give everything that differs from that one`,
  'base-not-pinned': (fault) => `outside a library a variation must say which exact base it means; ${hashWords(fault.base, fault.found)}`,
  'base-changed': (fault) => `the base "${fault.base}" has changed since this variation was made; if the figure is still right, write its new hash: ${fault.found}`,
  'hash-not-compared': (fault) => `the hash of ${quoted(fault.id)} is not compared here; read these files with readLibrary, or leave the hash out`,
  'duplicate-id': (fault) => `duplicate ${fault.kind} id "${fault.id}", already used by ${fault.firstFile}`,
  'no-library-file': () => 'a library is made of poses and sheets, in files with a name such as tree.pose.yaml or week.sheet.yaml, and this is none; give it such a name, or take it out',
};

const placeInside = ({ path, line, column }: Place): string => {
  if (line === undefined) return path.length === 0 ? '' : `${path.join('.')}: `;
  return path.length === 0 ? `line ${line}, column ${column}: ` : `${path.join('.')} (line ${line}): `;
};

const placeOf = (place: Place): string => {
  const inside = placeInside(place);
  if (place.document === undefined) return inside;
  return `document ${place.document}${inside === '' ? ': ' : `, ${inside}`}`;
};

/** The one English line about a problem: where it is, what is wrong, and what is allowed. */
export const messageOf = (fault: Fault, place: Place): string => {
  // The table is typed by code, so the sentence and the data always fit; the compiler cannot follow that through an index.
  const sentence = SENTENCES[fault.code] as (fault: Fault, place: Place) => string;
  return placeOf(place) + sentence(fault, place);
};
