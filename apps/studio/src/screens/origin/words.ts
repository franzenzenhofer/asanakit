/** What the origin of an asana or a sheet is called. */
import type { Origin } from '../../store/record.js';
import { ownerWords } from '../../ui/owner-words.js';
import { countWords, dayWords } from '../words.js';

export type Owner = Origin | 'library';

/** Where a parent is now. */
export type Place = 'library' | 'my-work' | 'away';

const IN_LIBRARY = 'asanakit library';

const withAuthor = (words: string, by: string | undefined): string => (by === undefined ? words : `${words}. By ${by}`);

/** `since` is missing for what comes with the Studio. */
export type Made = { readonly owner: 'library' } | { readonly owner: Origin; readonly since: string; readonly by?: string | undefined };

export const madeWords = (made: Made, now: Date): string =>
  (made.owner === 'library' ? IN_LIBRARY : withAuthor(`${made.owner === 'received' ? 'Received' : 'Made here'} ${dayWords(made.since, now)}`, made.by));

const PLACES: Readonly<Record<Place, string>> = { library: IN_LIBRARY, 'my-work': 'In My work', away: 'Not on this device' };

export const placeWords = ({ place, by }: { readonly place: Place; readonly by?: string | undefined }): string => withAuthor(PLACES[place], by);

/** Below the figure beside the original. */
export const sideWords = (owner: Owner): string => ownerWords({ kind: 'pose', origin: owner, name: '' }, 'short') ?? 'In the Library';

interface Names {
  readonly name: string;
  readonly original: string;
}

export const sameWords = ({ name, original }: Names): string =>
  (name === original ? `Nothing is different from '${original}'.` : `Only the name is different from '${original}'.`);

export const comparedWords = (original: string): string => `Compared with '${original}':`;

export const notComparedWords = (parent: string): string =>
  `The version of '${parent}' that this was made from is not on this device, so there is nothing to compare.`;

export const goneBackWords = ({ name, original }: Names): string =>
  `'${name}' is as it is in '${original}' again. What you had stays under Earlier versions.`;

/** Several versions may be of one day, so the time belongs to it. */
export const versionWords = (changedAt: string, now: Date): string =>
  `Changed ${dayWords(changedAt, now)} at ${new Date(changedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;

export const NO_VERSIONS = 'There is no earlier version on this device that is different from the present one.';

export const restoredWords = (name: string): string => `'${name}' is as it was before. What you had stays under Earlier versions.`;

/** `names`: what has a newer drawing, in the order of the sheet. */
export const newerWords = (names: readonly string[]): string => {
  const [only] = names;
  return names.length === 1 ? `'${String(only)}' has a newer drawing.` : `${countWords(names.length, 'asana')} have a newer drawing.`;
};

export const takenWords = (name: string): string => `'${name}' has the newer drawing now. What you had stays under Earlier versions.`;

export const declinedWords = (name: string): string => `'${name}' stays as it is here.`;
