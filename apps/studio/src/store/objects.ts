import type { DocumentKind } from '../engine/documents.js';
import { libraryText } from '../engine/library-text.js';
import { isGeneral } from '../remix/general.js';
import { prepare, recordAfter, refuse, type Reversal, type Step, type StoreChange } from './change.js';
import { answerOf, inStores, type Stores } from './db.js';
import { isDraftChange, type AsanaDraft, type DraftChange } from './draft-record.js';
import { changeDraft, listDrafts, readDraft, type DraftList } from './drafts.js';
import { objectsAdded } from './first-object.js';
import { tellNews } from './news.js';
import { keepStorage } from './persist.js';
import { inPortions } from './portions.js';
import {
  isReadable, isUnreadable, isWhole, keyOf, readRecord, refOf, textIn, unreadable,
  type ObjectRef, type ObjectVersion, type StoredObject, type UnreadableObject,
} from './record.js';
import { dropExpired, listDeleted, moveToTrash, takeBack, type DeletedObject, type WhenTaken } from './trash.js';
import { dropVersion, keepVersion, listVersions, takeVersions } from './versions.js';

/** For a removal the number by which `restore` brings the object back. */
type Outcome<C> = C extends { readonly do: 'remove' } ? number
  : C extends { readonly do: 'erase' | 'end-draft' } ? undefined
    : C extends { readonly do: 'keep-draft' } ? AsanaDraft : StoredObject;

export type Outcomes<Changes extends readonly StoreChange[]> = { readonly [Index in keyof Changes]: Outcome<Changes[Index]> };

export interface ObjectList {
  readonly objects: readonly StoredObject[];
  /** To be shown to the teacher by name, and to be part of every backup. */
  readonly unreadable: readonly UnreadableObject[];
}

/** What a backup holds, read in one step, so that nothing is missing that moves from a draft into a sheet meanwhile. */
export interface StoredWork extends ObjectList {
  readonly drafts: DraftList;
}

/** The asanas and sheets of the teacher on this device. Every failure is a `StoreError`. */
export interface ObjectStore {
  list(): Promise<ObjectList>;
  /** `undefined` when there is none. One that cannot be read is an error. */
  read(kind: DocumentKind, id: string): Promise<StoredObject | undefined>;
  /**
   * What the object was before, newest first: the last 20, and up to one more that waits for the last step to be taken back. After
   * an undo in an editor one of them says what the present one says. To restore one, replace the object with its text, `base`,
   * `bases` and `origin`.
   */
  versions(kind: DocumentKind, id: string): Promise<readonly ObjectVersion[]>;
  /** Which objects there are. It reads none of them, so it costs nothing beside `list`. */
  refs(): Promise<readonly ObjectRef[]>;
  /** What was removed in the last 30 days, the last one first. */
  deleted(): Promise<readonly DeletedObject[]>;
  /** Brings back all of these deleted objects, or none, each as it was, with its versions. */
  restore(numbers: readonly number[], whenTaken: WhenTaken): Promise<void>;
  /** What was changed and not saved, the last one first. */
  drafts(): Promise<DraftList>;
  /** The one with this id, see `draftIdOf`. One that cannot be read is an error. */
  draft(id: string): Promise<AsanaDraft | undefined>;
  /** Everything for a backup. */
  work(): Promise<StoredWork>;
  /** Does all changes, in this order, or none. Answers with the stored object of each. */
  change<const Changes extends readonly StoreChange[]>(changes: Changes): Promise<Outcomes<Changes>>;
}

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

const erase = async (stores: Stores, object: ObjectRef): Promise<undefined> => {
  await answerOf(stores.objects.delete(keyOf(object)));
  await takeVersions(stores, keyOf(object));
};

const decline = async (objects: IDBObjectStore, stored: unknown, declined: readonly string[]): Promise<StoredObject> => {
  const object = { ...stored as StoredObject, declined };
  await answerOf(objects.put(object));
  return object;
};

/** The text alone would not do: somebody may have gone on and come back to it, and then there are versions that this step did not make. */
const takeBackStep = async (stores: Stores, stored: unknown, { was, before }: Reversal): Promise<StoredObject> => {
  const { changedAt, declined } = stored as StoredObject;
  if (changedAt !== was.changedAt) return refuse({ code: 'changed-elsewhere', object: refOf(stored) });
  const object = { ...before, ...(declined === undefined ? {} : { declined }) };
  await answerOf(stores.objects.put(object));
  await dropVersion(stores, before);
  return object;
};

type AnyOutcome = StoredObject | AsanaDraft | number | undefined;

const apply = async (stores: Stores, step: Exclude<Step, DraftChange>, now: string): Promise<AnyOutcome> => {
  const { objects } = stores;
  if (step.do !== 'write') {
    const stored = await unchanged(objects, step.was);
    if (step.do === 'decline') return decline(objects, stored, step.declined);
    if (step.do === 'take-back') return takeBackStep(stores, stored, step);
    return step.do === 'remove' ? moveToTrash(stores, stored, now) : erase(stores, step.was);
  }
  const before = await placeFor(objects, step.content, step.was);
  const object = recordAfter(step, before, now);
  await answerOf(objects.put(object));
  if (before !== undefined && step.keepsVersion) await keepVersion(stores, before);
  return object;
};

const allRecords = ({ objects }: Stores): Promise<unknown[]> => answerOf<unknown[]>(objects.getAll());

const readObjects = async (records: readonly unknown[]): Promise<ObjectList> => {
  // Hundreds of texts take a phone seconds.
  const read = await inPortions(records, readRecord);
  return { objects: read.filter(isReadable), unreadable: read.filter(isUnreadable) };
};

const readWork = async (): Promise<StoredWork> => {
  const [records, drafts] = await inStores('readonly', async (stores) => [await allRecords(stores), await listDrafts(stores)] as const);
  return { ...await readObjects(records), drafts };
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

const listRefs = async (): Promise<readonly ObjectRef[]> => {
  const keys = await inStores('readonly', ({ objects }) => answerOf(objects.getAllKeys()));
  return (keys as [kind: string, id: string][]).map(([kind, id]) => ({ kind, id }));
};

/** No button offers it, so this is a mistake of the program. Undo of the first Save erases it, and that is allowed. */
const refuseGeneral = (changes: readonly StoreChange[]): void => {
  if (changes.some((change) => change.do === 'remove' && isGeneral(change.was))) throw new Error('General is always there and cannot be deleted');
};

const changeObjects = async (changes: readonly StoreChange[]): Promise<AnyOutcome[]> => {
  refuseGeneral(changes);
  const isAdding = changes.some((change) => change.do === 'add');
  const areFirst = isAdding && (await listRefs()).length === 0;
  const steps = await prepare(changes, [ownText, bundledText]);
  const now = new Date().toISOString();
  const outcomes = await inStores('readwrite', async (stores) => {
    const done: AnyOutcome[] = [];
    // One after the other: a later change may build on an earlier one.
    for (const step of steps) done.push(await (isDraftChange(step) ? changeDraft(stores, step) : apply(stores, step, now)));
    return done;
  });
  tellNews();
  if (isAdding || changes.some((change) => change.do === 'keep-draft')) void keepStorage();
  if (isAdding) objectsAdded({ areFirst });
  return outcomes;
};

const restoreObjects = async (numbers: readonly number[], whenTaken: WhenTaken): Promise<void> => {
  const now = new Date().toISOString();
  await inStores('readwrite', async (stores) => {
    for (const number of numbers) await takeBack(stores, number, { whenTaken, now });
  });
  tellNews();
};

/**
 * Fails at once where nothing could be stored later, before the teacher has made anything. Whatever was deleted more than
 * 30 days ago goes for good here, so call it once at the start of a page.
 */
export const openObjectStore = async (): Promise<ObjectStore> => {
  if ((crypto.subtle as SubtleCrypto | undefined) === undefined) refuse({ code: 'insecure-page' });
  await inStores('readwrite', (stores) => dropExpired(stores, Date.now()));
  return {
    list: async () => readObjects(await inStores('readonly', allRecords)),
    read: (kind, id) => readObject({ kind, id }),
    versions: (kind, id) => inStores('readonly', (stores) => listVersions(stores, keyOf({ kind, id }))),
    refs: listRefs,
    deleted: () => inStores('readonly', listDeleted),
    restore: restoreObjects,
    drafts: () => inStores('readonly', listDrafts),
    draft: (id) => inStores('readonly', (stores) => readDraft(stores, id)),
    work: readWork,
    change: async <const Changes extends readonly StoreChange[]>(changes: Changes) => await changeObjects(changes) as Outcomes<Changes>,
  };
};
