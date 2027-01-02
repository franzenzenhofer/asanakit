import { checkedDocument, type DocumentKind, type KeptDocument } from '../engine/documents.js';
import { forkWork, variationOf, writeWork, type Label, type Work, type WorkingDocuments } from '../engine/work.js';
import { lastChangedFirst, type StoredObject } from '../store/record.js';

/** Without letters and digits that are easily taken for each other. 32 of them, so that every byte leads to one equally often. */
const LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';
const ENDING_LENGTH = 5;
const LONGEST_START = 40;

/** For a name without a single Latin letter or digit, such as one in Cyrillic. */
const NAMELESS = 'my-own';

const startOf = (name: string): string => {
  const words = name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return words.join('-').slice(0, LONGEST_START).replace(/-$/, '') || NAMELESS;
};

/** An id for ever, made once from the first name. The five random letters keep two objects of one name apart. */
export const newId = (name: string): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(ENDING_LENGTH));
  return `${startOf(name)}-${Array.from(bytes, (byte) => LETTERS.charAt(byte % LETTERS.length)).join('')}`;
};

const labelled = (name: string): Label => ({ id: newId(name), name });

/** An asana becomes a variation, of the same base when it is one already. */
const copyAs = (original: Work<'pose'>, label: Label): Promise<Work<'pose'>> =>
  (original.base === undefined ? variationOf(original, label) : forkWork(original, label));

/** What a change makes of an asana that is not the teacher's own. It keeps its name: a mark says whose it is, and no word in the name. */
export const newVariation = (original: Work<'pose'>): Promise<Work<'pose'>> => copyAs(original, labelled(original.document.name));

/**
 * `now` is an asana that was `start` before it was changed, and both are to stay. It becomes a second object with an id of its own,
 * in the same form, which names `start` as what it was made from.
 */
export const asOwnVersion = async (start: Work<'pose'>, now: Work<'pose'>): Promise<Work<'pose'>> => {
  const { id, derivedFrom } = (await forkWork(start, labelled(now.document.name))).document;
  const document = { ...now.document, id, derivedFrom };
  return { ...now, document, text: writeWork(document, now.base) };
};

const YOUR_COPY = 'Your copy of ';

/** The name of a sheet in the middle of a sentence. A name that the teacher gave stays as it is written. */
export const nameInSentence = (name: string): string => (name.startsWith(YOUR_COPY) ? `y${name.slice(1)}` : name);

/** The first name that none of these has: "Your copy of Sun Salutation A", and "Your copy of Sun Salutation A 2" beside it. */
const freeName = (name: string, taken: readonly string[]): string => {
  const names = new Set(taken);
  let number = 1;
  while (names.has(number === 1 ? name : `${name} ${number}`)) number += 1;
  return number === 1 ? name : `${name} ${number}`;
};

/** A bundled series becomes a sheet of the teacher. `taken` are the names of their sheets. A copy of a copy does not say it twice. */
export const seriesCopy = (series: Work<'sheet'>, taken: readonly string[]): Promise<Work<'sheet'>> => {
  const { name } = series.document;
  return forkWork(series, labelled(freeName(name.startsWith(YOUR_COPY) ? name : `${YOUR_COPY}${name}`, taken)));
};

const isMadeFrom = (series: string, document: KeptDocument): boolean => document.kind === 'sheet' && document.derivedFrom.some(({ id }) => id === series);

/** The own sheets that were made from this series, also by way of another copy and under any name, the last changed first. */
export const copiesOf = (objects: readonly StoredObject[], series: string): readonly StoredObject[] =>
  objects.filter(({ kind, origin, text }) => kind === 'sheet' && origin === 'made-here' && isMadeFrom(series, checkedDocument(text))).toSorted(lastChangedFirst);

const VARIATION = ', variation';

/**
 * What the first change is made in: an asana becomes a variation, of the same base when it is one already. A sheet is copied with all its
 * steps, and it keeps its name, because that is the title on the paper. A collection keeps it too.
 */
export const ownCopy = async <Kind extends DocumentKind>(original: Work<Kind>): Promise<Work<Kind>> => {
  const { document } = original;
  if (document.kind !== 'pose') return forkWork(original, labelled(document.name));
  const label = labelled(document.name.endsWith(VARIATION) ? document.name : `${document.name}${VARIATION}`);
  return await copyAs(original as Work<'pose'>, label) as Work<Kind>;
};

const RECEIVED = ' (received)';

/** What `receivedCopy` calls something with this name. */
export const receivedName = (name: string): string => (name.endsWith(RECEIVED) ? name : `${name}${RECEIVED}`);

/** "Keep both": what came stays what it is, and gets an id and a name of its own beside the one that is here. */
export const receivedCopy = (original: Work): Promise<Work> => forkWork(original, labelled(receivedName(original.document.name)));

/**
 * For work that must not take the place of its parent, because somebody else changed that meanwhile. The function it gives
 * turns every state of the parent into one of a second object, in the same form, with an id and a name of its own.
 */
export const copyBeside = async <Kind extends DocumentKind>(
  parent: Work<Kind>,
): Promise<(state: WorkingDocuments[Kind]) => WorkingDocuments[Kind]> => {
  const { id, derivedFrom } = (await forkWork(parent, labelled(`${parent.document.name} (copy)`))).document;
  return (state) => ({ ...state, id, name: `${state.name} (copy)`, derivedFrom });
};
