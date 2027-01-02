/** Sentences that several screens say about stored work. */
import type { WhyMissing } from '../engine/sheet-reading.js';
import { daysBetween } from '../store/backup-age.js';
import type { StoreFault } from '../store/faults.js';
import type { ObjectRef, RecordFault, UnreadableObject } from '../store/record.js';
import { whyRefusedWords } from './settings/words.js';
import { daysLeft } from '../store/trash-time.js';

const KINDS: Readonly<Record<string, string>> = { pose: 'asana', sheet: 'sheet', collection: 'collection' };

/** What a teacher calls it. A damaged record may say anything about itself. */
export const kindWord = (kind: string): string => KINDS[kind] ?? 'entry';

/** An id is the only name of an object whose name could not be read. */
export const nameOf = ({ name, id }: ObjectRef): string => name ?? id;

const quoted = (object: ObjectRef): string => `'${nameOf(object)}'`;

/** Whose an asana is that is not of the Library. */
export const OWNER_WORDS = { 'made-here': 'Mine', received: 'Shared with you' } as const;

/** For a list of any length: "3 sheets", "1 asana". */
export const countWords = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/** The numbers of steps, as they are printed: "step 2", "steps 2, 8 and 14". */
export const stepsWords = (numbers: readonly number[]): string => {
  const inOrder = [...numbers].sort((one, other) => one - other);
  const last = inOrder.pop();
  return inOrder.length === 0 ? `step ${last}` : `steps ${inOrder.join(', ')} and ${last}`;
};

type Sentences = { readonly [Code in StoreFault['code']]: (fault: Extract<StoreFault, { readonly code: Code }>) => string };

const SENTENCES: Sentences = {
  'insecure-page': () => 'Studio can keep your work only on a page whose address begins with https.',
  'storage-full': () => 'This device has no room left for Studio, so nothing was changed.',
  'storage-failed': ({ reason }) => `The browser did not let Studio use its storage, so nothing was changed. It says: ${reason}`,
  'library-failed': () => 'The Library could not be loaded, so nothing was changed. Check the connection and try again.',
  'not-a-document': () => 'Studio cannot store this, because it could not read it again. Nothing was changed.',
  taken: ({ object }) => `${quoted(object)} already has this place in My work, so nothing was changed.`,
  'changed-elsewhere': ({ object }) => `${quoted(object)} was changed in another tab meanwhile, so nothing was changed here.`,
  gone: ({ object }) => `${quoted(object)} was deleted in another tab meanwhile.`,
  'not-deleted': () => 'This is no longer in Recently deleted.',
  'other-identity': ({ object }) => `This is another ${kindWord(object.kind)} than ${quoted(object)}, so nothing was changed.`,
  'settings-refused': ({ refused }) => `Nothing was made, because it needs your settings, and ${whyRefusedWords(refused)}. Choose again in Settings.`,
  unreadable: ({ object }) => `Studio cannot read ${quoted(object)}, so it stays as it is.`,
};

export const faultWords = (fault: StoreFault): string => (SENTENCES[fault.code] as (given: StoreFault) => string)(fault);

const whyWords = (why: RecordFault): string => {
  // The first mistake is enough to know what happened, and there is always one.
  if (why.code === 'format') return why.problems.slice(0, 1).map(({ message }) => message).join('');
  return why.code === 'damaged-record' ? 'a part of it is missing or damaged' : 'its name and its text do not belong together';
};

/** Names an object that nobody can read, says why, and that it is not lost. */
export const unreadableWords = (object: UnreadableObject): string =>
  `Studio cannot read the ${kindWord(object.kind)} ${quoted(object)}. It stays on this device as it is. The reason: ${whyWords(object.why)}.`;

/** A day as somebody says it, in the time of this device: "today", "yesterday", "on 3 December", "on 3 December 2025". */
export const dayWords = (time: string, now: Date): string => {
  const then = new Date(time);
  const days = daysBetween(then, now);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  const year = then.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' as const };
  return `on ${then.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...year })}`;
};

export const deletedWords = (deletedAt: string, now: Date): string =>
  `Deleted ${dayWords(deletedAt, now)}, ${countWords(daysLeft(Date.parse(deletedAt), now.getTime()), 'day')} left`;

const NO_FIGURE: Readonly<Record<WhyMissing, string>> = {
  'not-loaded': 'The drawing of this asana could not be loaded, so there is no figure of it.',
  'other-version': 'The Library has another drawing of this asana than the one this sheet means, so none is shown.',
  'not-here': 'This asana is not on this device, so there is no figure of it.',
  'no-side': 'This asana does not say which side it shows, so there is no figure for this step.',
};

/** Why a step of a sheet has no figure. Its place stays, and nothing else is drawn in it. */
export const noFigureWords = (why: WhyMissing): string => NO_FIGURE[why];

/** Over an asana that was opened from a sheet with another drawing of it. */
export const OTHER_DRAWING = 'The sheet has another drawing of this asana and keeps it. This is the one the Library has now.';

/** "Tree", "Tree and Crow", "Tree, Crow and 3 more". */
export const listWords = (names: readonly string[]): string => {
  const [first = '', second, ...others] = names.map((name) => `'${name}'`);
  if (second === undefined) return first;
  return others.length === 0 ? `${first} and ${second}` : `${first}, ${second} and ${others.length} more`;
};

export const notLoadedWords = (names: readonly string[]): string =>
  `The drawing${names.length === 1 ? '' : 's'} of ${listWords(names)} could not be loaded. Check the connection and try again.`;

export const noPagesWords = (missing: number): string =>
  `${countWords(missing, 'step')} of this sheet ${missing === 1 ? 'has' : 'have'} no figure on this device, so its pages cannot be shown.`;

export const tooManyPagesWords = ({ wanted, needed }: { readonly wanted: number; readonly needed: number }): string =>
  `This sheet should have ${countWords(wanted, 'page')} at most, and it needs ${needed}.`;

/** Why there is no Print at the moment, and both ways out. */
export const cannotFitWords = (pages: { readonly wanted: number; readonly needed: number }): string =>
  `${tooManyPagesWords(pages)} Choose Free, or take something off the pages below.`;

/** What becomes of the choices for a sheet that is not the teacher's own. */
export const onlyThisPrintWords = (origin: 'library' | 'received'): string =>
  `${origin === 'received' ? 'This sheet was shared with you' : 'This sheet belongs to the Library'}, so your choices count for this print only. In a sheet of your own they stay.`;

export const movedPrintWords = (name: string): string =>
  `This sheet was changed or deleted elsewhere meanwhile. Your choices are in a copy, '${name}'.`;

/** The command in place of Edit, where a draft waits. */
export const CONTINUE = 'Continue editing';
