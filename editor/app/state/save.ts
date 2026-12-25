import { serializePose, type PoseSpecInput, type SheetSpecInput } from '@asanakit/format/index.js';
import { bundleSheet, uniqueId, usedPoseIds } from '@asanakit/sheet/index.js';
import type { Collection } from './collection.js';
import { pose, poseSavedAs } from './doc.js';
import { library } from './library.js';
import { poseSources } from './pose-sources.js';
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
  // Ids of library poses and ids that sheets name are never free: the steps naming them would show this pose instead.
  const sheets = [sheet.value, ...collection.mySheets.value.map((s) => s.spec)];
  const reserved = [...library().byId.keys(), ...sheets.flatMap(usedPoseIds)];
  const id = entryId(pose.value.id, poseSavedAs.value, collection.myPoses.value.map((p) => p.id), reserved);
  const doc: PoseSpecInput = { ...pose.value, id };
  collection.savePose({ id, name: doc.name, yaml: serializePose(doc) });
  pose.value = doc;
  poseSavedAs.value = id;
};

/** A saved sheet holds copies of the own poses it uses, so no later edit or deletion can change it. */
export const saveSheet = (collection: Collection): void => {
  collection.refresh();
  const id = entryId(sheet.value.id, sheetSavedAs.value, collection.mySheets.value.map((s) => s.id), []);
  const doc: SheetSpecInput = { ...bundleSheet(sheet.value, poseSources(collection.myPoses.value)), id };
  collection.saveSheet({ id, name: doc.name, spec: doc });
  sheet.value = doc;
  sheetSavedAs.value = id;
};
