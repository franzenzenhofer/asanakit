import { baseField, readDocument, type ContentHash, type DocumentFault, type DocumentKind, type KeptDocument } from '../engine/documents.js';

/** Made on this device, or received and kept as it came. The first change of a received object makes a copy. */
export type Origin = 'made-here' | 'received';

/** One asana, one sheet or one collection of the teacher. The text is the truth; kind, id, name and hash only repeat what it says. */
export interface StoredObject {
  readonly kind: DocumentKind;
  readonly id: string;
  readonly name: string;
  /** The YAML document, letter by letter as it was given. */
  readonly text: string;
  readonly hash: ContentHash;
  /**
   * Only for a variation: the text of the asana it was made from, in exactly that version. With it the variation can be
   * drawn and changed for ever, whatever happens to the original.
   */
  readonly base?: string;
  /** Only for a sheet with variations in it: the same for each asana they were made from, every text once. */
  readonly bases?: readonly string[];
  /**
   * The hashes of all its earlier versions, oldest first, each once. The present one is among them when it was a version before, or
   * when only something changed that the hash leaves out. By them an old copy that comes back is known as old.
   */
  readonly earlierHashes: readonly ContentHash[];
  /** Points in time as `2026-12-25T18:30:00.000Z`. */
  readonly createdAt: string;
  readonly changedAt: string;
  readonly origin: Origin;
  /** The newer drawings that the teacher said no to, see `remix/pins.ts`. It is known on this device only. */
  readonly declined?: readonly string[];
}

/** The order of every list of own work. */
export const lastChangedFirst = (one: StoredObject, other: StoredObject): number => Date.parse(other.changedAt) - Date.parse(one.changedAt);

/** What belongs to an object as a whole and not to one version of it. Whose it was does not: a received one may have taken the place of an own one. */
const OF_THE_OBJECT = ['earlierHashes', 'createdAt', 'declined'] as const;

/** An earlier version of an object: what it was from `changedAt` on, with everything that is needed to restore it. */
export type ObjectVersion = Omit<StoredObject, typeof OF_THE_OBJECT[number]>;

/** Leaves out by name and not in by name, so that a new field of the record is not forgotten here. */
export const versionOf = (object: StoredObject): ObjectVersion =>
  Object.fromEntries(Object.entries(object).filter(([field]) => !OF_THE_OBJECT.some((other) => other === field))) as unknown as ObjectVersion;

/** Whether both say the same and belong to the same person. The text names what a variation is made from by its hash, so that is the same too. */
export const isSameState = (one: ObjectVersion, other: ObjectVersion): boolean => one.text === other.text && one.origin === other.origin;

/** Enough to say which object is meant. The name is missing when even that could not be read. */
export interface ObjectRef {
  readonly kind: string;
  readonly id: string;
  readonly name?: string;
}

/** Where the store has the object. */
export const keyOf = ({ kind, id }: ObjectRef): IDBValidKey => [kind, id];

export type RecordFault =
  | DocumentFault
  /** Fields are missing or hold something else. */
  | { readonly code: 'damaged-record' }
  /** The fields name another document than the text. */
  | { readonly code: 'contradicts-text' };

/**
 * A record this version cannot read. It may be the only copy of somebody's work, so it stays where it is and nothing is
 * written over it. The teacher is told, and a backup carries it.
 */
export interface UnreadableObject extends ObjectRef {
  readonly why: RecordFault;
  /** The text, if there is one. */
  readonly text?: string;
  /** The whole record as it is stored. */
  readonly stored: unknown;
}

const HASH = /^sha256:[0-9a-f]{64}$/;

const isHash = (value: unknown): boolean => typeof value === 'string' && HASH.test(value);

const isText = (value: unknown): boolean => typeof value === 'string';

const isTime = (value: unknown): boolean => typeof value === 'string' && !Number.isNaN(Date.parse(value));

const FIELDS: { readonly [Field in keyof StoredObject]-?: (value: unknown) => boolean } = {
  kind: (value) => value === 'pose' || value === 'sheet' || value === 'collection',
  id: isText,
  name: isText,
  text: isText,
  hash: isHash,
  base: (value) => value === undefined || isText(value),
  bases: (value) => value === undefined || (Array.isArray(value) && value.every(isText)),
  earlierHashes: (value) => Array.isArray(value) && value.every(isHash),
  createdAt: isTime,
  changedAt: isTime,
  origin: (value) => value === 'made-here' || value === 'received',
  declined: (value) => value === undefined || (Array.isArray(value) && value.every(isText)),
};

/** IndexedDB takes no record without its key, `kind` and `id`, so every record is a map. */
const fieldsOf = (stored: unknown): Readonly<Record<string, unknown>> => stored as Readonly<Record<string, unknown>>;

/** Whether every field is there. What the text says is another question. */
export const isWhole = (stored: unknown): stored is StoredObject =>
  Object.entries(FIELDS).every(([field, isRight]) => isRight(fieldsOf(stored)[field]));

export const textIn = (stored: unknown): string | undefined => {
  const { text } = fieldsOf(stored);
  return typeof text === 'string' ? text : undefined;
};

export const refOf = (stored: unknown): ObjectRef => {
  const { kind, id, name } = fieldsOf(stored);
  return { kind: String(kind), id: String(id), ...(typeof name === 'string' ? { name } : {}) };
};

export const unreadable = (stored: unknown, why: RecordFault): UnreadableObject => {
  const text = textIn(stored);
  return { ...refOf(stored), why, stored, ...(text === undefined ? {} : { text }) };
};

/** Whether it holds the asanas that its text says only the difference from, and holds none without a reason. */
const hasItsBases = (stored: StoredObject, document: KeptDocument): boolean =>
  (['base', 'bases'] as const).every((field) => (stored[field] !== undefined) === (field === baseField(document)));

export const readRecord = (stored: unknown): StoredObject | UnreadableObject => {
  if (!isWhole(stored)) return unreadable(stored, { code: 'damaged-record' });
  const reading = readDocument(stored.text);
  if ('fault' in reading) return unreadable(stored, reading.fault);
  const { kind, id, name } = reading.document;
  if (!hasItsBases(stored, reading.document)) return unreadable(stored, { code: 'damaged-record' });
  const agrees = kind === stored.kind && id === stored.id && name === stored.name;
  return agrees ? stored : unreadable(stored, { code: 'contradicts-text' });
};

export const isUnreadable = (object: StoredObject | UnreadableObject): object is UnreadableObject => 'why' in object;

export const isReadable = (object: StoredObject | UnreadableObject): object is StoredObject => !isUnreadable(object);
