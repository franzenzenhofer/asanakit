import { answerOf, type Stores } from './db.js';
import { isSameState, keyOf, versionOf, type ObjectVersion, type StoredObject } from './record.js';

/** How many earlier versions of one object are shown. Their hashes stay with the object for ever. */
export const KEPT = 20;

/** Takes out the version that says the same as this object, and gives the numbers of the others, oldest first. */
const takeOut = async ({ versions, versionsOf }: Stores, object: StoredObject): Promise<readonly IDBValidKey[]> => {
  const key = keyOf(object);
  const all = await answerOf<unknown[]>(versionsOf.getAll(key)) as ObjectVersion[];
  const numbers = await answerOf(versionsOf.getAllKeys(key));
  const isOut = all.map((version) => isSameState(version, object));
  for (const [index, number] of numbers.entries()) if (isOut[index] === true) await answerOf(versions.delete(number));
  return numbers.filter((_, index) => isOut[index] !== true);
};

/**
 * Adds a version and lets the oldest ones go, but not the one whose place it takes: there is one more than are shown until the
 * next step, so that this step can be taken back. The same state is there once, or going to and fro would push out all others.
 */
export const keepVersion = async (stores: Stores, object: StoredObject): Promise<void> => {
  const others = await takeOut(stores, object);
  for (const number of others.slice(0, -KEPT)) await answerOf(stores.versions.delete(number));
  await answerOf(stores.versions.add(versionOf(object)));
};

/** The step that made a version of this object is taken back. */
export const dropVersion = async (stores: Stores, object: StoredObject): Promise<void> => {
  await takeOut(stores, object);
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

/** The last one first. */
export const listVersions = async ({ versionsOf }: Stores, key: IDBValidKey): Promise<readonly ObjectVersion[]> =>
  (await answerOf<unknown[]>(versionsOf.getAll(key)) as ObjectVersion[]).reverse();
