/** A collection, ready to be handed over. There is no link to one: nothing but a file has room for all of it. */
import type { Collection, CollectionItem } from '../engine/collection-edits.js';
import { packCollection, type CollectionIncluded, type CollectionPack, type FindSource } from '../engine/collection-file.js';
import { LARGEST_FILE } from '../engine/received-file.js';
import { fileName } from './file-name.js';
import type { NamedFile } from './parcel.js';

export interface CollectionParcel {
  readonly included: CollectionIncluded;
  readonly file: NamedFile;
}

export type NoFile = Extract<CollectionPack, { readonly fault: unknown }>['fault'] | { readonly code: 'file-too-large' };

export type CollectionParcels =
  | {
    readonly whole: CollectionParcel;
    /** Only when there are notes. */
    readonly withoutNotes?: CollectionParcel;
    readonly missing: readonly CollectionItem[];
  }
  | { readonly fault: NoFile };

/** `find` gives what this device has for an item. Whoever gets the file can open it, so none is made that is larger than Import takes. */
export const prepareCollection = async (collection: Collection, find: FindSource): Promise<CollectionParcels> => {
  const pack = await packCollection(collection, find);
  if ('fault' in pack) return pack;
  if (new Blob([pack.text]).size > LARGEST_FILE) return { fault: { code: 'file-too-large' } };
  const name = fileName(collection.name, 'asanakit.yaml');
  const parcelOf = ({ included, text }: { readonly included: CollectionIncluded; readonly text: string }): CollectionParcel => ({ included, file: { name, text } });
  return { whole: parcelOf(pack), missing: pack.missing, ...(pack.withoutNotes === undefined ? {} : { withoutNotes: parcelOf(pack.withoutNotes) }) };
};
