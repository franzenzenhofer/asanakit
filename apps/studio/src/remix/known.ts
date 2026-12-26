import type { ContentHash } from '../engine/documents.js';
import type { StoredObject } from '../store/record.js';

/**
 * What a received object is to somebody who has one with its id. `same`: the same content. `older`: it was like this before.
 * `other`: the contents differ, and nobody can say which one is newer.
 */
export interface Known {
  readonly place: 'my-work' | 'library';
  readonly as: 'same' | 'older' | 'other';
}

interface Here {
  readonly own: Pick<StoredObject, 'hash' | 'earlierHashes'> | undefined;
  readonly library: ContentHash | undefined;
}

/** Undefined for something new. The teacher's own one counts before the one of the Library, as when it is opened. */
export const knownAs = (hash: ContentHash, { own, library }: Here): Known | undefined => {
  if (own !== undefined) {
    if (own.hash === hash) return { place: 'my-work', as: 'same' };
    return { place: 'my-work', as: own.earlierHashes.includes(hash) ? 'older' : 'other' };
  }
  return library && { place: 'library', as: library === hash ? 'same' : 'other' };
};
