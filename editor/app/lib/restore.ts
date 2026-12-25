import { serializePose, serializeSheet } from '@asanakit/format/index.js';
import { keepMeaning, usedPoseIds } from '@asanakit/sheet/index.js';
import type { Collection, SavedPose, SavedSheet } from '../state/collection.js';
import { loadPose, pose } from '../state/doc.js';
import { stagedKV, STORED, type KV, type StagedKV } from '../state/kv.js';
import { library } from '../state/library.js';
import { poseSources } from '../state/pose-sources.js';
import { setAside } from '../state/quarantine.js';
import { loadSheet, sheet, sheetSavedAs } from '../state/sheet-doc.js';
import { poseIsBlank, sheetIsBlank, type Backup } from './backup.js';
import { addUnsaved, mergeEntries, poseKind, sheetKind } from './merge.js';

export interface RestoreResult {
  /** How many entries "My poses" and "My sheets" gained. */
  readonly poses: number;
  readonly sheets: number;
  /** How many of them stand beside a different one that had the same id. */
  readonly keptBoth: number;
  /** How many texts were new to this device and could not be read. */
  readonly unreadable: number;
  /** An unsaved pose or sheet of the backup is open again. */
  readonly opened: boolean;
}

/** What one kind of document becomes. Nothing has been written or shown yet. */
interface Plan<T> {
  readonly list: readonly T[];
  readonly keptBoth: number;
  /** Brings the unsaved document of the backup back on screen, where only a blank one would be replaced. */
  readonly open?: () => void;
}

const linkOf = (savedAs: string | undefined, ids: ReadonlyMap<string, string>): string | null =>
  savedAs === undefined ? null : ids.get(savedAs) ?? null;

const planPoses = (here: Collection, backup: Backup): Plan<SavedPose> => {
  // As when saving: library ids and ids that sheets name are never free for another pose.
  const sheets = [sheet.value, ...[...here.mySheets.value, ...backup.sheets].map((saved) => saved.spec)];
  const reserved = [...library().byId.keys(), ...sheets.flatMap(usedPoseIds)];
  const { list, ids, keptBoth } = mergeEntries(here.myPoses.value, backup.poses, poseKind, reserved);
  if (backup.poseDraft === undefined) return { list, keptBoth };

  const { document, savedAs } = backup.poseDraft;
  if (poseIsBlank()) return { list, keptBoth, open: () => loadPose(document, linkOf(savedAs, ids)) };
  const yaml = serializePose(document);
  if (serializePose(pose.value) === yaml) return { list, keptBoth };
  const entry = { id: document.id, name: document.name, yaml, savedAt: backup.createdAt };
  return { list: addUnsaved(list, entry, poseKind, reserved), keptBoth };
};

/** `poses` are the own poses after the restore; every sheet of both sides keeps showing what it showed before. */
const planSheets = (here: Collection, backup: Backup, poses: readonly SavedPose[]): Plan<SavedSheet> => {
  const kind = sheetKind(poses);
  const [hereBefore, inBackup, after] = [poseSources(here.myPoses.value), poseSources(backup.poses), poseSources(poses)];
  const existing = here.mySheets.value.map((saved) => ({ ...saved, spec: keepMeaning(saved.spec, hereBefore, after) }));
  const incoming = backup.sheets.map((saved) => ({ ...saved, spec: keepMeaning(saved.spec, inBackup, after) }));
  const { list, ids, keptBoth } = mergeEntries(existing, incoming, kind, []);
  if (backup.sheetDraft === undefined) return { list, keptBoth };

  const { savedAs } = backup.sheetDraft;
  const document = keepMeaning(backup.sheetDraft.document, inBackup, after);
  if (sheetIsBlank()) return { list, keptBoth, open: () => loadSheet(document, linkOf(savedAs, ids)) };
  if (serializeSheet(keepMeaning(sheet.value, hereBefore, after)) === serializeSheet(document)) return { list, keptBoth };
  const entry = { id: document.id, name: document.name, spec: document, savedAt: backup.createdAt };
  return { list: addUnsaved(list, entry, kind, []), keptBoth };
};

const commit = (staged: StagedKV): void => {
  try {
    staged.commit();
  } catch (cause) {
    throw new Error('The backup does not fit, because this device\'s storage is full. Nothing was changed.', { cause });
  }
};

/**
 * Adds a backup to what is on this device. Nothing here is replaced or removed:
 * different documents with one id are both kept, and full storage changes nothing.
 */
export const restoreBackup = (kv: KV, here: Collection, backup: Backup): RestoreResult => {
  here.refresh();
  const before = { poses: here.myPoses.value, sheets: here.mySheets.value.length };
  const poses = planPoses(here, backup);
  const sheets = planSheets(here, backup, poses.list);
  const workingSheet = keepMeaning(sheet.value, poseSources(before.poses), poseSources(poses.list));

  const staged = stagedKV(kv);
  staged.set(STORED.poses, JSON.stringify(poses.list));
  staged.set(STORED.sheets, JSON.stringify(sheets.list));
  const unreadable = backup.unreadable.filter((item) => setAside(staged, item)).length;
  commit(staged);

  here.refresh();
  if (workingSheet !== sheet.value) loadSheet(workingSheet, sheetSavedAs.value);
  poses.open?.();
  sheets.open?.();
  return {
    poses: poses.list.length - before.poses.length,
    sheets: sheets.list.length - before.sheets,
    keptBoth: poses.keptBoth + sheets.keptBoth,
    unreadable,
    opened: poses.open !== undefined || sheets.open !== undefined,
  };
};

const counted = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** The result in words for the teacher. */
export const describeRestore = ({ poses, sheets, keptBoth, unreadable, opened }: RestoreResult): string => {
  if (poses + sheets + unreadable === 0 && !opened) return 'Everything in this backup is already here. Nothing was added.';
  return [
    `Backup restored. Added ${counted(poses, 'pose', 'poses')} and ${counted(sheets, 'sheet', 'sheets')}.`,
    ...(opened ? ['The work you had open is open again.'] : []),
    ...(keptBoth === 0 ? [] : [
      `${counted(keptBoth, 'was', 'were')} different on this device. Both versions are kept, and the one from the file is marked "(from backup)".`,
    ]),
    ...(unreadable === 0 ? [] : [`${counted(unreadable, 'item', 'items')} in the file could not be read. The app keeps the original text.`]),
  ].join(' ');
};
