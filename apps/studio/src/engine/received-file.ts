/** A file with several asanas and sheets in it: a collection that somebody shares, a backup, or documents one after the other. */
import {
  contentHash, isPin, isVariation, readBundle, serializeDocument,
  type Bundle, type CollectionSpec, type ContentHash, type OwnDocument, type PoseEntryInput, type PoseSpec, type Problem,
} from '@franzenzenhofer/asanakit-engine';
import { draftsIn, settingsIn, unreadableNames, wasReceived } from './backup-file.js';
import type { DocumentFault, KeptDocument } from './documents.js';
import { identify, type FindText } from './identity.js';
import { libraryText } from './library-text.js';

/**
 * In bytes. A backup of 150 asanas and 50 sheets has half of it, and a larger text would keep the page busy for a long time.
 * No backup is made that is larger.
 */
export const LARGEST_FILE = 3_000_000;

export interface FileDocument extends Pick<KeptDocument, 'kind' | 'id' | 'name'> {
  readonly text: string;
  /** The hashes it had before, oldest first. Only a backup says them, and they hold for the document it means: see `earlierOf`. */
  readonly earlierHashes: readonly ContentHash[];
  /** In a backup, whether the teacher made it or got it from somebody. Everything in another file is somebody else's. */
  readonly origin: 'made-here' | 'received';
  /** The hash that the list of a backup has for it. */
  readonly listedHash?: ContentHash;
}

/**
 * What it was before, once its own hash is known. When the list means another document than the one that is there, somebody
 * changed the file by hand, and nobody can say that this one is later than what a teacher has.
 */
export const earlierOf = ({ earlierHashes, listedHash }: FileDocument, hash: ContentHash): readonly ContentHash[] =>
  (listedHash === hash ? earlierHashes : []);

export interface SeveralDocuments {
  readonly backupFrom?: string;
  /** What belongs to somebody, in the order of the file. */
  readonly documents: readonly FileDocument[];
  /** The names of what Studio could not read when it made the backup. The file has it as it was stored. */
  readonly unreadable: readonly string[];
  /** The settings in a backup, as the file has them. */
  readonly settings?: unknown;
  /** The records of the drafts in a backup, as the file has them. */
  readonly drafts?: readonly unknown[];
  /** Everything that is wrong in the file. What it is about may still be among the documents. */
  readonly problems: readonly Problem[];
  /** Where the bases are that only came along. */
  readonly places: readonly FindText[];
}

export type FileReading = 'one-document' | SeveralDocuments | { readonly fault: DocumentFault };

const wholePoses = (documents: readonly OwnDocument[]): readonly PoseSpec[] =>
  documents.filter((document): document is PoseSpec => document.kind === 'pose' && !isVariation(document));

/** Every whole asana of the file by its content, also those that belong to nobody. */
const posesIn = async ({ documents, carried }: Bundle): Promise<ReadonlyMap<ContentHash, PoseSpec>> =>
  new Map([...carried, ...await Promise.all(wholePoses(documents).map(async (pose) => [await contentHash(pose), pose] as const))]);

/** A sheet leaves its file, so it takes the asanas along that it only names. That changes nothing in its hash. */
const withPoses = (document: OwnDocument, poses: ReadonlyMap<ContentHash, PoseSpec>): OwnDocument => {
  if (document.kind !== 'sheet') return document;
  const whole = (entry: PoseEntryInput): PoseEntryInput => {
    const pose = isPin(entry) && entry.hash !== undefined ? poses.get(entry.hash) : undefined;
    return pose?.id === entry.id ? pose : entry;
  };
  return { ...document, poses: document.poses.map(whole) };
};

/** An asana can be there in several versions, and a place gives one text for an id. So there are as many places as versions. */
const placesOf = (poses: Iterable<PoseSpec>): readonly FindText[] => {
  const versions: Map<string, PoseSpec>[] = [];
  for (const pose of poses) {
    const free = versions.find((byId) => !byId.has(pose.id));
    if (free === undefined) versions.push(new Map([[pose.id, pose]]));
    else free.set(pose.id, pose);
  }
  return versions.map((byId): FindText => (id) => {
    const pose = byId.get(id);
    return Promise.resolve(pose && serializeDocument(pose));
  });
};

/** In another version of the format nothing of a file is read, whichever of its documents says so, and with whatever word. One that says none is only damaged. */
const otherVersion = ({ problems }: Bundle): Problem | undefined =>
  problems.find((problem) => problem.code === 'wrong-version' && problem.received !== undefined && problem.received !== null);

const historyIn = ({ header }: Bundle, { kind, id }: OwnDocument): Pick<FileDocument, 'earlierHashes' | 'listedHash' | 'origin'> => {
  if (header?.kind !== 'backup') return { earlierHashes: [], origin: 'received' };
  const item = header.items.find((one) => one.kind === kind && one.id === id);
  if (item === undefined) return { earlierHashes: [], origin: 'made-here' };
  return { earlierHashes: item.earlier, listedHash: item.hash, origin: wasReceived(item) ? 'received' : 'made-here' };
};

/**
 * What came along is meant as it came, and from now on as it is here. So the list names no version of it. An item that means
 * another version than the one in the file, or one that nobody can compare, goes on saying which: it never becomes another drawing.
 */
const listOf = async (collection: CollectionSpec, documents: readonly OwnDocument[], places: readonly FindText[]): Promise<CollectionSpec> => {
  const itemOf = async (item: CollectionSpec['items'][number]): Promise<CollectionSpec['items'][number]> => {
    const { kind, id, hash } = item;
    const found = documents.find((one) => one.kind === kind && one.id === id);
    if (found === undefined || hash === undefined) return item;
    const identity = await identify(found, [...places, libraryText]);
    return 'hash' in identity && identity.hash === hash ? { kind, id } : item;
  };
  return { ...collection, items: await Promise.all(collection.items.map(itemOf)) };
};

const several = async (bundle: Bundle): Promise<SeveralDocuments> => {
  const { header, documents, problems } = bundle;
  const poses = await posesIn(bundle);
  const places = placesOf(poses.values());
  const all = header?.kind === 'collection' ? [await listOf(header, documents, places), ...documents] : documents;
  return {
    ...(header?.kind === 'backup' ? { backupFrom: header.date, drafts: draftsIn(header), ...(settingsIn(header) === undefined ? {} : { settings: settingsIn(header) }) } : {}),
    documents: all.map((document): FileDocument => {
      const { kind, id, name } = document;
      return { kind, id, name, text: serializeDocument(withPoses(document, poses)), ...historyIn(bundle, document) };
    }),
    unreadable: header?.kind === 'backup' ? unreadableNames(header) : [],
    problems,
    places,
  };
};

/** Reads the text of a file. The text of a single document is as good as the document, so it is not given again. */
export const readSeveral = async (text: string): Promise<FileReading> => {
  const bundle = await readBundle(text);
  const refused = otherVersion(bundle);
  if (refused !== undefined) return { fault: { code: 'format', problems: [refused] } };
  const { header, documents, problems } = bundle;
  if (header === undefined && problems.length === 0 && documents.length === 1) return 'one-document';
  return documents.length === 0 && problems.length > 0 ? { fault: { code: 'format', problems } } : several(bundle);
};
