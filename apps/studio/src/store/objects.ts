import type { DocumentKind } from '../engine/documents.js';
import { libraryText } from '../engine/library-text.js';
import { prepare, recordAfter, refuse, type Change, type Step } from './change.js';
import { answerOf, inStores, type Stores } from './db.js';
import {
  isReadable, isUnreadable, isWhole, readRecord, refOf, textIn, unreadable,
  type ObjectRef, type ObjectVersion, type StoredObject, type UnreadableObject,
} from './record.js';
import { dropVersions, keepVersion, listVersions } from './versions.js';

type Outcome<C> = C extends { readonly do: 'remove' } ? undefined : StoredObject;

type Outcomes<Changes extends readonly Change[]> = { readonly [Index in keyof Changes]: Outcome<Changes[Index]> };

export interface ObjectList {
  readonly objects: readonly StoredObject[];
  /** To be shown to the teacher by name, and to be part of every backup. */
  readonly unreadable: readonly UnreadableObject[];
}

/** The asanas and sheets of the teacher on this device. Every failure is a `StoreError`. */
export interface ObjectStore {
  list(): Promise<ObjectList>;
  /** `undefined` when there is none. One that cannot be read is an error. */
  read(kind: DocumentKind, id: string): Promise<StoredObject | undefined>;
  /** What the object was before, newest first. To restore one, replace the object with its text, `base` and `bases`. */
  versions(kind: DocumentKind, id: string): Promise<readonly ObjectVersion[]>;
  /** Does all changes, in this order, or none. Answers with the stored object of each, and `undefined` for a removal. */
  change<const Changes extends readonly Change[]>(changes: Changes): Promise<Outcomes<Changes>>;
}

const keyOf = ({ kind, id }: ObjectRef): IDBValidKey => [kind, id];

/**
 * The record under this key, if it still holds the text the caller has seen. The whole text is compared: an id can be
 * given again after a removal, and the hash leaves out who made a document and where it came from.
 */
const unchanged = async (objects: IDBObjectStore, was: StoredObject | UnreadableObject): Promise<unknown> => {
  const stored: unknown = await answerOf(objects.get(keyOf(was)));
  if (stored === undefined) return refuse({ code: 'gone', object: refOf(was) });
  if (textIn(stored) !== was.text) return refuse({ code: 'changed-elsewhere', object: refOf(stored) });
  return stored;
};

/** The record that a write replaces, or nothing for a new object. */
const placeFor = async (objects: IDBObjectStore, content: ObjectRef, was?: StoredObject): Promise<StoredObject | undefined> => {
  if (was === undefined) {
    const there: unknown = await answerOf(objects.get(keyOf(content)));
    return there === undefined ? undefined : refuse({ code: 'taken', object: refOf(there) });
  }
  const stored = await unchanged(objects, was);
  return isWhole(stored) ? stored : refuse({ code: 'unreadable', object: unreadable(stored, { code: 'damaged-record' }) });
};

const apply = async (stores: Stores, step: Step, now: string): Promise<StoredObject | undefined> => {
  const { objects } = stores;
  if (step.do === 'remove') {
    await unchanged(objects, step.was);
    await answerOf(objects.delete(keyOf(step.was)));
    await dropVersions(stores, keyOf(step.was));
    return undefined;
  }
  const before = await placeFor(objects, step.content, step.was);
  const object = recordAfter(step, before, now);
  await answerOf(objects.put(object));
  if (before !== undefined && step.keepsVersion) await keepVersion(stores, keyOf(before), before);
  return object;
};

const listObjects = async (): Promise<ObjectList> => {
  const records = await inStores('readonly', ({ objects }) => answerOf<unknown[]>(objects.getAll()));
  const read = records.map(readRecord);
  return { objects: read.filter(isReadable), unreadable: read.filter(isUnreadable) };
};

const readObject = async (ref: ObjectRef): Promise<StoredObject | undefined> => {
  const stored = await inStores('readonly', ({ objects }) => answerOf<unknown>(objects.get(keyOf(ref))));
  if (stored === undefined) return undefined;
  const object = readRecord(stored);
  return isUnreadable(object) ? refuse({ code: 'unreadable', object }) : object;
};

/** The text of an asana of the teacher, as it is now. */
const ownText = async (id: string): Promise<string | undefined> => {
  const stored = await inStores('readonly', ({ objects }) => answerOf<unknown>(objects.get(keyOf({ kind: 'pose', id }))));
  return stored === undefined ? undefined : textIn(stored);
};

const bundledText = (id: string): Promise<string | undefined> =>
  libraryText(id).catch((cause: unknown) => refuse({ code: 'library-failed', reason: String(cause) }));

const changeObjects = async (changes: readonly Change[]): Promise<(StoredObject | undefined)[]> => {
  const steps = await prepare(changes, [ownText, bundledText]);
  const now = new Date().toISOString();
  return inStores('readwrite', async (stores) => {
    const outcomes: (StoredObject | undefined)[] = [];
    // One after the other: a later change may build on an earlier one.
    for (const step of steps) outcomes.push(await apply(stores, step, now));
    return outcomes;
  });
};

/** Fails at once where nothing could be stored later, before the teacher has made anything. */
export const openObjectStore = async (): Promise<ObjectStore> => {
  if ((crypto.subtle as SubtleCrypto | undefined) === undefined) refuse({ code: 'insecure-page' });
  await inStores('readonly', ({ objects }) => answerOf(objects.count()));
  return {
    list: listObjects,
    read: (kind, id) => readObject({ kind, id }),
    versions: (kind, id) => inStores('readonly', (stores) => listVersions(stores, keyOf({ kind, id }))),
    change: async <const Changes extends readonly Change[]>(changes: Changes) => await changeObjects(changes) as Outcomes<Changes>,
  };
};
