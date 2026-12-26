import {
  blankPose, blankSheet, parseAuthoredPose, parseAuthoredSheet, serializePose, serializeSheet, type PoseSpecInput,
  type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { z } from 'zod';
import { checkSavedPose, checkSavedSheet, readList, sortEntries, type SavedPose, type SavedSheet } from '../state/collection.js';
import { pose, poseSavedAs } from '../state/doc.js';
import { savedAsKey, STORED, type KV, type StoredKey } from '../state/kv.js';
import { allQuarantined, type Unreadable } from '../state/quarantine.js';
import { sheet, sheetSavedAs } from '../state/sheet-doc.js';

/** Raised when the file changes shape. Files with a lower number must stay readable forever. */
const BACKUP_VERSION = 1;

const draftSchema = z.object({ yaml: z.string(), savedAs: z.string().optional() });

/** Entries stay unchecked here: one bad entry must not make the whole file unreadable. */
const fileSchema = z.object({
  'asanakit-backup': z.literal(BACKUP_VERSION),
  createdAt: z.string(),
  poses: z.array(z.unknown()),
  sheets: z.array(z.unknown()),
  /** The two documents being worked on, when they are more than blank. */
  drafts: z.object({ pose: draftSchema.optional(), sheet: draftSchema.optional() }),
  /** Raw texts the app could not read. */
  unreadable: z.array(z.object({ key: z.enum(STORED), text: z.string(), savedAs: z.string().optional() })),
});

type BackupFile = z.output<typeof fileSchema>;
type DraftText = z.output<typeof draftSchema>;

interface Draft<T> {
  readonly document: T;
  readonly savedAs: string | undefined;
}

/** A backup after reading: every document in it is checked, and what failed is kept as raw text. */
export interface Backup {
  readonly createdAt: string;
  readonly poses: readonly SavedPose[];
  readonly sheets: readonly SavedSheet[];
  readonly poseDraft: Draft<PoseSpecInput> | undefined;
  readonly sheetDraft: Draft<SheetSpecInput> | undefined;
  readonly unreadable: readonly Unreadable[];
}

/** Nothing would be lost by replacing the working pose: it is the blank one the app starts with. */
export const poseIsBlank = (): boolean => poseSavedAs.value === null && serializePose(pose.value) === serializePose(blankPose());

export const sheetIsBlank = (): boolean =>
  sheetSavedAs.value === null && serializeSheet(sheet.value) === serializeSheet(blankSheet());

const draftOf = (yaml: string, savedAs: string | null): DraftText => ({ yaml, ...(savedAs === null ? {} : { savedAs }) });

/** Everything stored that the app cannot read: what was set aside, and what still lies where it was found. */
export const unreadableWork = (kv: KV): Unreadable[] => {
  const storedDraft = (key: StoredKey): DraftText | undefined => {
    const yaml = kv.get(key);
    return yaml === null ? undefined : draftOf(yaml, kv.get(savedAsKey(key)));
  };
  return [
    ...allQuarantined(kv),
    ...readList(kv, STORED.poses, checkSavedPose).unreadable.map(({ text }) => ({ key: STORED.poses, text })),
    ...readList(kv, STORED.sheets, checkSavedSheet).unreadable.map(({ text }) => ({ key: STORED.sheets, text })),
    ...readDraft(STORED.poseDraft, storedDraft(STORED.poseDraft), parseAuthoredPose).unreadable,
    ...readDraft(STORED.sheetDraft, storedDraft(STORED.sheetDraft), parseAuthoredSheet).unreadable,
  ];
};

/** Everything the teacher has on this device, as the text of one file. */
export const createBackup = (kv: KV, now: Date): string => {
  const backup: BackupFile = {
    'asanakit-backup': BACKUP_VERSION,
    createdAt: now.toISOString(),
    poses: [...readList(kv, STORED.poses, checkSavedPose).entries],
    sheets: [...readList(kv, STORED.sheets, checkSavedSheet).entries],
    // From the screen, not from storage: when storage is full, this file is what saves the newest edits.
    drafts: {
      ...(poseIsBlank() ? {} : { pose: draftOf(serializePose(pose.value), poseSavedAs.value) }),
      ...(sheetIsBlank() ? {} : { sheet: draftOf(serializeSheet(sheet.value), sheetSavedAs.value) }),
    },
    unreadable: unreadableWork(kv),
  };
  return JSON.stringify(backup, null, 2);
};

/** The document, or its raw text when it cannot be read. */
const readDraft = <T>(key: StoredKey, draft: DraftText | undefined, read: (yaml: string) => T):
{ draft?: Draft<T>; unreadable: Unreadable[] } => {
  if (draft === undefined) return { unreadable: [] };
  const { yaml, savedAs } = draft;
  try {
    return { draft: { document: read(yaml), savedAs }, unreadable: [] };
  } catch {
    return { unreadable: [{ key, text: yaml, ...(savedAs === undefined ? {} : { savedAs }) }] };
  }
};

const checked = (file: BackupFile): Backup => {
  const poses = sortEntries(file.poses, checkSavedPose);
  const sheets = sortEntries(file.sheets, checkSavedSheet);
  const pose = readDraft(STORED.poseDraft, file.drafts.pose, parseAuthoredPose);
  const sheet = readDraft(STORED.sheetDraft, file.drafts.sheet, parseAuthoredSheet);
  return {
    createdAt: file.createdAt,
    poses: poses.entries,
    sheets: sheets.entries,
    poseDraft: pose.draft,
    sheetDraft: sheet.draft,
    unreadable: [
      ...file.unreadable.map(({ key, text, savedAs }) => ({ key, text, ...(savedAs === undefined ? {} : { savedAs }) })),
      ...poses.unreadable.map(({ text }) => ({ key: STORED.poses, text })),
      ...sheets.unreadable.map(({ text }) => ({ key: STORED.sheets, text })),
      ...pose.unreadable,
      ...sheet.unreadable,
    ],
  };
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const versionSchema = z.object({ 'asanakit-backup': z.number() });

/** The backup in a file the teacher chose, or an error that says in plain words what is wrong with the file. */
export const readBackup = (text: string, fileName: string): Backup => {
  const file = parseJson(text);
  const version = versionSchema.safeParse(file).data?.['asanakit-backup'];
  if (version !== undefined && version > BACKUP_VERSION) {
    throw new Error(`"${fileName}" was made by a newer version of this app. Close the app, open it again and retry. Nothing was changed.`);
  }
  const result = fileSchema.safeParse(file);
  if (!result.success) throw new Error(`"${fileName}" is not an asanakit backup. Nothing was changed.`, { cause: result.error });
  return checked(result.data);
};
