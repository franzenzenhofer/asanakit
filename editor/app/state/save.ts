import type { PoseSpecInput, SheetSpecInput } from '@asanakit/model/index.js';
import { uniqueId, type Collection } from './collection.js';
import { pose, poseSavedAs } from './doc.js';
import { library } from './library.js';
import { toYaml } from './serialize.js';
import { sheet, sheetSavedAs } from './sheet-doc.js';

/**
 * Which entry a save writes to. Two documents can carry the same id (a shared
 * link, an upload, a second tab), so the id alone never decides: only a document
 * that was opened from a saved entry, or saved before, writes to that entry.
 */
const entryId = (ownId: string, savedAs: string | null, savedIds: readonly string[], reserved: Iterable<string>): string =>
  savedAs !== null && savedIds.includes(savedAs) ? savedAs : uniqueId(ownId, new Set([...savedIds, ...reserved]));

export const savePose = (collection: Collection): void => {
  collection.refresh();
  // A library id is never free: a sheet step naming it would show the library pose.
  const id = entryId(pose.value.id, poseSavedAs.value, collection.myPoses.value.map((p) => p.id), library().byId.keys());
  const doc: PoseSpecInput = { ...pose.value, id };
  collection.savePose({ id, name: doc.name, yaml: toYaml(doc) });
  pose.value = doc;
  poseSavedAs.value = id;
};

export const saveSheet = (collection: Collection): void => {
  collection.refresh();
  const id = entryId(sheet.value.id, sheetSavedAs.value, collection.mySheets.value.map((s) => s.id), []);
  const doc: SheetSpecInput = { ...sheet.value, id };
  collection.saveSheet({ id, name: doc.name, spec: doc });
  sheet.value = doc;
  sheetSavedAs.value = id;
};
