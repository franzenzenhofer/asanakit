import { answerOf, type Stores } from './db.js';
import { versionOf, type ObjectVersion, type StoredObject } from './record.js';

/** How many earlier versions of one object are kept. Their hashes stay with the object for ever. */
const KEPT = 20;

/** Adds a version and lets the oldest ones go. */
export const keepVersion = async ({ versions, versionsOf }: Stores, key: IDBValidKey, object: StoredObject): Promise<void> => {
  await answerOf(versions.add(versionOf(object)));
  const numbers = await answerOf(versionsOf.getAllKeys(key));
  for (const number of numbers.slice(0, -KEPT)) await answerOf(versions.delete(number));
};

/** With the object go its versions, oldest first, so that they never turn up under another one that gets the same id. */
export const takeVersions = async ({ versions, versionsOf }: Stores, key: IDBValidKey): Promise<readonly ObjectVersion[]> => {
  const taken = await answerOf<unknown[]>(versionsOf.getAll(key)) as ObjectVersion[];
  for (const number of await answerOf(versionsOf.getAllKeys(key))) await answerOf(versions.delete(number));
  return taken;
};

/** Puts back what `takeVersions` gave. */
export const putVersions = async ({ versions }: Stores, taken: readonly ObjectVersion[]): Promise<void> => {
  for (const version of taken) await answerOf(versions.add(version));
};

export const listVersions = async ({ versionsOf }: Stores, key: IDBValidKey): Promise<readonly ObjectVersion[]> =>
  (await answerOf<unknown[]>(versionsOf.getAll(key)) as ObjectVersion[]).reverse();
