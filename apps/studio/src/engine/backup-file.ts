/** The text of a backup: one file with everything a teacher has, section 13.1 of the format. `received-file.ts` reads it. */
import { contentHash, parsePose, readBundle, writeBundle, type BackupSpecInput, type ContentHash, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { checkedDocument, type DocumentKind } from './documents.js';
import type { Source } from './work.js';

export interface BackedUp extends Source {
  readonly kind: DocumentKind;
  readonly id: string;
  readonly hash: ContentHash;
  readonly earlierHashes: readonly ContentHash[];
  readonly origin: 'made-here' | 'received';
}

export interface BackupContents {
  /** As `2026-12-25`. */
  readonly date: string;
  readonly objects: readonly BackedUp[];
  /** The records that nobody can read, as they are stored. */
  readonly unreadable: readonly unknown[];
  /** The records of the drafts as they are stored, also those that nobody can read. */
  readonly drafts?: readonly unknown[];
  /** The settings as they are stored. Without any, nobody has chosen something on this device. */
  readonly settings?: unknown;
}

/** What the format has no field for stands under keys of the Studio. A record nobody can read is no document, so it is in the header. */
const RECEIVED = 'x-received';
const UNREADABLE = 'x-unreadable';
const SETTINGS = 'x-settings';
const DRAFTS = 'x-drafts';

type BackupItem = BackupSpecInput['items'][number];

const itemOf = ({ kind, id, hash, earlierHashes, origin }: BackedUp): BackupItem =>
  ({ kind, id, hash, earlier: [...earlierHashes], ...(origin === 'received' ? { [RECEIVED]: true } : {}) });

/** The asanas that variations were made from, each once, without those that are whole objects of the backup themselves. */
const basesBeside = async (objects: readonly BackedUp[]): Promise<readonly PoseSpec[]> => {
  const whole = new Set(objects.filter(({ kind, base }) => kind === 'pose' && base === undefined).map(({ hash }) => hash));
  const texts = new Set(objects.flatMap(({ base, bases = [] }) => (base === undefined ? bases : [base, ...bases])));
  const poses = [...texts].map((text) => parsePose(text));
  const byHash = new Map(await Promise.all(poses.map(async (pose) => [await contentHash(pose), pose] as const)));
  return [...byHash].filter(([hash]) => !whole.has(hash)).map(([, pose]) => pose);
};

/** A record can hold a field without a value, and a file cannot. */
const listUnder = (key: string, records: readonly unknown[]): object =>
  (records.length === 0 ? {} : { [key]: JSON.parse(JSON.stringify(records)) as unknown });

export const backupText = async ({ date, objects, unreadable, drafts = [], settings }: BackupContents): Promise<string> => {
  const header: BackupSpecInput = {
    asanakit: 4, kind: 'backup', date, items: objects.map(itemOf),
    ...(settings === undefined ? {} : { [SETTINGS]: settings }),
    ...listUnder(DRAFTS, drafts),
    ...listUnder(UNREADABLE, unreadable),
  };
  return writeBundle([header, ...objects.map(({ text }) => checkedDocument(text)), ...await basesBeside(objects)]);
};

/**
 * Reads the text of a backup again and gives the first thing that is wrong. The list in it has the hash of every object, so
 * whatever is missing or different is found.
 */
export const wrongInBackup = async (text: string): Promise<string | undefined> => (await readBundle(text)).problems[0]?.message;

const under = (map: object, key: string): unknown => (map as Readonly<Record<string, unknown>>)[key];

export const wasReceived = (item: BackupItem): boolean => under(item, RECEIVED) === true;

/** Whatever the file has there. `readSettings` says whether this Studio can use it. */
export const settingsIn = (header: BackupSpecInput): unknown => under(header, SETTINGS);

/** Whatever the file has there. `remix/drafts-import.ts` says which of it this Studio can use. */
export const draftsIn = (header: BackupSpecInput): readonly unknown[] => {
  const records = under(header, DRAFTS);
  return Array.isArray(records) ? records : [];
};

/** What the unreadable ones are called, or their ids. Any program may have written the key, so whatever has neither is passed over. */
export const unreadableNames = (header: BackupSpecInput): readonly string[] => {
  const records = under(header, UNREADABLE);
  if (!Array.isArray(records)) return [];
  return records.flatMap((record: unknown) => {
    const { name, id } = Object(record) as { readonly name?: unknown; readonly id?: unknown };
    return [name, id].filter((word) => typeof word === 'string').slice(0, 1);
  });
};
