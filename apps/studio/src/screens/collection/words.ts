/** Sentences about collections. */
import type { CollectionItem } from '../../engine/collection-edits.js';
import type { Origin } from '../../store/record.js';
import { countWords, kindWord, listWords, OWNER_WORDS } from '../words.js';

interface Counts {
  readonly sheets: number;
  readonly asanas: number;
}

/** "2 sheets, 1 asana". What there is none of is not named. */
export const holdsWords = ({ sheets, asanas }: Counts): string => {
  const counted = [[sheets, 'sheet'], [asanas, 'asana']] as const;
  return counted.flatMap(([count, word]) => (count === 0 ? [] : [countWords(count, word)])).join(', ') || 'Nothing in it yet';
};

const capital = (word: string): string => `${word.slice(0, 1).toUpperCase()}${word.slice(1)}`;

/** What stands below the name of an item: what it is, and whose, unless it is the teacher's own. */
export const itemWords = (kind: string, origin: Origin | 'library'): string => {
  const owner = { library: 'Library', received: OWNER_WORDS.received, 'made-here': undefined }[origin];
  return [capital(kindWord(kind)), ...(owner === undefined ? [] : [owner])].join(', ');
};

/** Why an item of the list cannot be opened. */
export const awayWords = (is: 'deleted' | 'unreadable' | 'missing', { kind, hash }: CollectionItem): string => {
  const thing = capital(kindWord(kind));
  if (is === 'deleted') return `${thing}. In Recently deleted`;
  if (is === 'unreadable') return `Studio cannot read this ${kindWord(kind)}`;
  return `${thing}. Not on this device${hash === undefined ? '' : ' in the version that is meant'}`;
};

/** Where one item is after a move, or that several have moved. */
export const placeWords = (moved: readonly { readonly name: string; readonly place: number }[], all: number, way: 'up' | 'down'): string => {
  const [first, ...others] = moved;
  if (first !== undefined && others.length === 0) return `${first.name} is now ${first.place} of ${all}`;
  return `${countWords(moved.length, 'thing')} moved ${way}`;
};

export const takenOutWords = (names: readonly string[]): string =>
  `${listWords(names)} ${names.length === 1 ? 'is' : 'are'} taken out of this collection, and not deleted.`;

export const withoutWords = (names: readonly string[]): string =>
  `${listWords(names)} ${names.length === 1 ? 'is' : 'are'} deleted or not on this device, so the file goes without ${names.length === 1 ? 'it' : 'them'}.`;

/** Why there is no file. */
export const noFileWords = (fault: { readonly code: 'drawing-missing'; readonly names: readonly string[] } | { readonly code: 'file-too-large' }): string => {
  if (fault.code === 'file-too-large') return 'All of this together is larger than any file of Studio. Take something out, or make two collections of it.';
  const { names } = fault;
  return `${listWords(names)} ${names.length === 1 ? 'uses' : 'use'} drawings that could not be loaded, so there is no file. Check the connection and try again.`;
};
