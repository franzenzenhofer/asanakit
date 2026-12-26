/** What the origin of an asana or a sheet is called. */
import type { Origin } from '../../store/record.js';
import { dayWords, OWNER_WORDS } from '../words.js';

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
export const sideWords = (owner: Owner): string => (owner === 'library' ? 'In the Library' : OWNER_WORDS[owner]);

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
