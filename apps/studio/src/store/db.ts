import { FORMAT_VERSION } from '../engine/documents.js';
import { StoreError } from './faults.js';

/** The database of the Studio. This file is the one place that knows how IndexedDB answers. */
const DATABASE = 'asanakit-studio';

/** Goes up by one when the stores below change. */
const SHAPE = 2;

/** Nothing reads another format or other stores, so a database that has one of them begins again, empty. */
const VERSION = FORMAT_VERSION * 1000 + SHAPE;
const OBJECTS = 'objects';

/** An id belongs to one document of its kind, as in the format: an asana and a sheet may have the same. */
const OBJECT_KEY = ['kind', 'id'];

/** Earlier versions of the objects. Each has a number for its key, so the order of the numbers is the order in time. */
const VERSIONS = 'versions';
const BY_OBJECT = 'object';

/** What was deleted and can still be restored. The same id may be in it several times, so each has a number for its key. */
const DELETED = 'deleted';
const DELETED_KEY = 'number';
const BY_TIME = 'deletedAt';

/** What this device knows of the last backup. */
const BACKUPS = 'backups';

/** What the teacher chose for this device. */
const SETTINGS = 'settings';

/** What somebody has changed in an asana and not saved. Each names itself by what it was made from, so there is one for each. */
const DRAFTS = 'drafts';
const DRAFT_KEY = 'id';

/** When a sheet was last opened on this device. It is known here only, and no backup has it. */
const RECENT = 'recent';

/** The stores of one transaction. */
export interface Stores {
  readonly objects: IDBObjectStore;
  readonly versions: IDBObjectStore;
  /** The versions by the key of their object, oldest first. */
  readonly versionsOf: IDBIndex;
  readonly deleted: IDBObjectStore;
  /** The deleted ones by the time they went, oldest first. */
  readonly deletedByTime: IDBIndex;
  readonly backups: IDBObjectStore;
  readonly settings: IDBObjectStore;
  readonly drafts: IDBObjectStore;
  readonly recent: IDBObjectStore;
}

/** A transaction that this code gave up itself has no error of its own. */
const causeOf = (error: DOMException | null): Error => error ?? new Error('the transaction was given up');

export const answerOf = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = (): void => resolve(request.result);
    request.onerror = (): void => reject(causeOf(request.error));
  });

const beginEmpty = (database: IDBDatabase): void => {
  for (const name of [...database.objectStoreNames]) database.deleteObjectStore(name);
  database.createObjectStore(OBJECTS, { keyPath: OBJECT_KEY });
  database.createObjectStore(VERSIONS, { autoIncrement: true }).createIndex(BY_OBJECT, OBJECT_KEY);
  database.createObjectStore(DELETED, { keyPath: DELETED_KEY, autoIncrement: true }).createIndex(BY_TIME, BY_TIME);
  database.createObjectStore(BACKUPS);
  database.createObjectStore(SETTINGS);
  database.createObjectStore(DRAFTS, { keyPath: DRAFT_KEY });
  database.createObjectStore(RECENT);
};

const open = (): Promise<IDBDatabase> => {
  const request = indexedDB.open(DATABASE, VERSION);
  request.onupgradeneeded = (): void => beginEmpty(request.result);
  return answerOf(request);
};

const asStoreError = (cause: unknown): StoreError => {
  if (cause instanceof StoreError) return cause;
  if (cause instanceof Error && cause.name === 'QuotaExceededError') return new StoreError({ code: 'storage-full' }, { cause });
  return new StoreError({ code: 'storage-failed', reason: String(cause) }, { cause });
};

/** Only a finished transaction is stored. Full storage may show as late as that, after every single request went well. */
const finished = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = (): void => resolve();
    transaction.onabort = (): void => reject(causeOf(transaction.error));
  });

const storesOf = (transaction: IDBTransaction): Stores => {
  const versions = transaction.objectStore(VERSIONS);
  const deleted = transaction.objectStore(DELETED);
  return {
    objects: transaction.objectStore(OBJECTS), versions, versionsOf: versions.index(BY_OBJECT), deleted, deletedByTime: deleted.index(BY_TIME),
    backups: transaction.objectStore(BACKUPS), settings: transaction.objectStore(SETTINGS),
    drafts: transaction.objectStore(DRAFTS), recent: transaction.objectStore(RECENT),
  };
};

const run = async <T>(transaction: IDBTransaction, work: (stores: Stores) => Promise<T>): Promise<T> => {
  const giveUp = (error: unknown): never => {
    // When the browser ended the transaction itself, its requests only say "aborted" and the transaction says why.
    if (transaction.error !== null) throw transaction.error;
    transaction.abort();
    throw error;
  };
  const [result] = await Promise.all([work(storesOf(transaction)).catch(giveUp), finished(transaction)]);
  return result;
};

/**
 * Does the work in one transaction: all of it is stored, or nothing. The work may wait only for requests to the stores it
 * gets, because the transaction ends as soon as it waits for anything else.
 *
 * Every piece of work opens the database for itself. A browser may cut a connection that is kept, and every save after
 * that would fail.
 */
export const inStores = async <T>(
  mode: 'readonly' | 'readwrite', work: (stores: Stores) => Promise<T>,
): Promise<T> => {
  try {
    const database = await open();
    try {
      // Strict: it counts as stored when it is on the disk, not when the system has promised to write it.
      return await run(database.transaction([OBJECTS, VERSIONS, DELETED, BACKUPS, SETTINGS, DRAFTS, RECENT], mode, { durability: 'strict' }), work);
    } finally {
      database.close();
    }
  } catch (error) {
    throw asStoreError(error);
  }
};
