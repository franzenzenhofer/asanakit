import { answerOf, type Stores } from './db.js';
import { refuse } from './change.js';
import { keyOf, readRecord, refOf, type ObjectVersion, type StoredObject, type UnreadableObject } from './record.js';
import { KEPT_FOR } from './trash-time.js';
import { putVersions, takeVersions } from './versions.js';

/** An object in Recently deleted. Nothing of it was changed, so that a restore gives back everything. */
export interface DeletedObject {
  /** By it the object is restored. An id would not do: it can be given again and deleted again. */
  readonly number: number;
  /** A point in time as `2026-12-25T18:30:00.000Z`. */
  readonly deletedAt: string;
  readonly object: StoredObject | UnreadableObject;
}

/**
 * What happens to an object that has got the id meanwhile, such as the same sheet received once more. `refuse`: it stays,
 * and nothing is restored. `exchange`: it goes to Recently deleted itself. So both are kept, and no id ever changes.
 */
export type WhenTaken = 'refuse' | 'exchange';

/** As it is in the database. `object` is the whole record, also one that nobody can read. */
interface DeletedRecord {
  readonly number: number;
  readonly deletedAt: string;
  readonly object: unknown;
  /** Oldest first. They wait here and not among the others, where another object of this id would find them. */
  readonly versions: readonly ObjectVersion[];
}

/** Answers with the number by which the object can be restored. */
export const moveToTrash = async (stores: Stores, object: unknown, deletedAt: string): Promise<number> => {
  const key = keyOf(refOf(object));
  const versions = await takeVersions(stores, key);
  await answerOf(stores.objects.delete(key));
  const record: Omit<DeletedRecord, 'number'> = { deletedAt, object, versions };
  return await answerOf(stores.deleted.add(record)) as number;
};

export const takeBack = async (
  stores: Stores, number: number, { whenTaken, now }: { readonly whenTaken: WhenTaken; readonly now: string },
): Promise<void> => {
  const record = await answerOf<unknown>(stores.deleted.get(number)) as DeletedRecord | undefined;
  if (record === undefined) return refuse({ code: 'not-deleted' });
  const there: unknown = await answerOf(stores.objects.get(keyOf(refOf(record.object))));
  if (there !== undefined) {
    if (whenTaken === 'refuse') return refuse({ code: 'taken', object: refOf(there) });
    await moveToTrash(stores, there, now);
  }
  await answerOf(stores.objects.put(record.object));
  await putVersions(stores, record.versions);
  await answerOf(stores.deleted.delete(number));
};

export const listDeleted = async ({ deletedByTime }: Stores): Promise<readonly DeletedObject[]> => {
  const records = await answerOf<unknown[]>(deletedByTime.getAll()) as DeletedRecord[];
  return records.reverse().map(({ number, deletedAt, object }) => ({ number, deletedAt, object: readRecord(object) }));
};

/** Removes for good what was deleted too long before `now`, in milliseconds. */
export const dropExpired = async ({ deleted, deletedByTime }: Stores, now: number): Promise<void> => {
  const expired = IDBKeyRange.upperBound(new Date(now - KEPT_FOR).toISOString(), true);
  for (const number of await answerOf(deletedByTime.getAllKeys(expired))) await answerOf(deleted.delete(number));
};
