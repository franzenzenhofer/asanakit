/** What the items of a collection are on this device. */
import { itemKey, type CollectionItem } from '../../engine/collection-edits.js';
import type { ContentHash } from '../../engine/documents.js';
import { bundledLibrary, libraryAsana, libraryPose, librarySheet } from '../../engine/library.js';
import { listWork, type ListedWork } from '../../engine/listed-work.js';
import { libraryHash } from '../../engine/received.js';
import type { Source } from '../../engine/work.js';
import type { ObjectStore } from '../../store/objects.js';
import { isReadable, lastChangedFirst, type Origin, type StoredObject, type UnreadableObject } from '../../store/record.js';
import type { DeletedObject } from '../../store/trash.js';
import { nameOf } from '../words.js';

export type MemberWork = ListedWork<Source & Pick<StoredObject, 'hash'>>;

export type Member = { readonly item: CollectionItem; readonly name: string } & (
  | { readonly is: 'here'; readonly origin: Origin | 'library'; readonly work: MemberWork }
  /** It can come back, and has its old place then. */
  | { readonly is: 'deleted'; readonly deleted: DeletedObject }
  | { readonly is: 'unreadable' }
  /** Or another version of it is here than the one that is meant. */
  | { readonly is: 'missing' }
);

/** Everything that an item can mean, by `itemKey`. */
export interface Shelves {
  /** The last one that was changed first. */
  readonly objects: readonly StoredObject[];
  readonly own: ReadonlyMap<string, StoredObject | UnreadableObject>;
  readonly deleted: ReadonlyMap<string, DeletedObject>;
  /** Of the sheets of the Library. Its asanas have theirs already. */
  readonly sheetHashes: ReadonlyMap<string, ContentHash | undefined>;
}

const hashSheets = async (): Promise<Shelves['sheetHashes']> =>
  new Map(await Promise.all([...bundledLibrary().sheets.keys()].map(async (id) => [id, await libraryHash({ kind: 'sheet', id })] as const)));

export const readShelves = async (store: Pick<ObjectStore, 'list' | 'deleted'>): Promise<Shelves> => {
  const [{ objects, unreadable }, deleted, sheetHashes] = await Promise.all([store.list(), store.deleted(), hashSheets()]);
  return {
    objects: objects.toSorted(lastChangedFirst),
    own: new Map([...objects, ...unreadable].map((object) => [itemKey(object), object])),
    // Of two with one key the one that was deleted last counts, and a map keeps the later entry.
    deleted: new Map(deleted.toReversed().map((one) => [itemKey(one.object), one])),
    sheetHashes,
  };
};

const bundled = new Map<string, MemberWork>();

/** Written once: the text of an asana takes a moment, and a collection asks for it after every change. */
const bundledWork = (item: CollectionItem, sheetHashes: Shelves['sheetHashes']): MemberWork | undefined => {
  const { kind, id } = item;
  const known = bundled.get(itemKey(item));
  if (known !== undefined) return known;
  const [source, hash] = kind === 'pose' ? [libraryAsana(id), libraryPose(id)?.hash] : [librarySheet(id), sheetHashes.get(id)];
  if (source === undefined || hash === undefined) return undefined;
  const work = listWork({ ...source, hash });
  bundled.set(itemKey(item), work);
  return work;
};

/** An item with a hash means that version and no other. */
const isMeant = ({ hash }: CollectionItem, found: { readonly hash?: ContentHash }): boolean => hash === undefined || hash === found.hash;

const deletedMember = (item: CollectionItem, deleted: DeletedObject | undefined): Member | undefined => {
  if (deleted === undefined || !isMeant(item, isReadable(deleted.object) ? deleted.object : {})) return undefined;
  return { item, name: nameOf(deleted.object), is: 'deleted', deleted };
};

/** The teacher's own one counts before the one of the Library, as when it is opened. */
const memberOf = (item: CollectionItem, { own, deleted, sheetHashes }: Shelves): Member => {
  const object = own.get(itemKey(item));
  if (object !== undefined && !isReadable(object)) return { item, name: nameOf(object), is: 'unreadable' };
  if (object !== undefined && isMeant(item, object)) return { item, name: object.name, is: 'here', origin: object.origin, work: listWork(object) };
  const library = bundledWork(item, sheetHashes);
  if (library !== undefined && isMeant(item, library.object)) return { item, name: library.name, is: 'here', origin: 'library', work: library };
  const gone = object === undefined ? deletedMember(item, deleted.get(itemKey(item))) : undefined;
  return gone ?? { item, name: item.id, is: 'missing' };
};

export const membersOf = (items: readonly CollectionItem[], shelves: Shelves): readonly Member[] => items.map((item) => memberOf(item, shelves));
