import { applyVariation } from './apply-variation.js';
import type { BackupSpec } from './collection.js';
import { contentHash } from './content-hash.js';
import type { ContentHash } from './hash.js';
import type { AnyDocument } from './parse.js';
import type { Path } from './problem.js';
import type { PoseSpec } from './schema.js';
import { isPin, isWhole, usedPoseIds, type PoseEntryInput, type SheetSpec } from './sheet.js';
import { isVariation, type VariationSpec } from './variation.js';
import { FORMAT_VERSION } from './version.js';

/* Which poses the documents of one file name by a hash, and which hash each document has with the help of the others. */

/** A document that can belong to somebody. */
export type OwnDocument = Exclude<AnyDocument, BackupSpec>;

/** Where a document says which exact pose it was made from, or which one it shows. */
export interface Reference {
  readonly as: 'base' | 'pin';
  readonly id: string;
  readonly hash?: ContentHash | undefined;
  readonly path: Path;
  /** The id of the pose that names it: of the document, or of an entry of the sheet. */
  readonly entry: string;
}

/** An entry of a sheet that has everything a pose needs, and may leave out what the sheet says for it. */
const asPose = <Entry extends PoseEntryInput>(entry: Entry): Entry & Pick<PoseSpec, 'asanakit' | 'kind'> =>
  ({ ...entry, asanakit: FORMAT_VERSION, kind: 'pose' });

export const referencesOf = (document: OwnDocument): readonly Reference[] => {
  if (document.kind === 'collection') return [];
  if (document.kind === 'pose') return isVariation(document) ? [{ as: 'base', id: document.extends.id, hash: document.extends.hash, path: ['extends'], entry: document.id }] : [];
  return document.poses.flatMap((entry, index): Reference[] => {
    if (isPin(entry)) return [{ as: 'pin', id: entry.id, hash: entry.hash, path: ['poses', index], entry: entry.id }];
    return isVariation(entry) ? [{ as: 'base', id: entry.extends.id, hash: entry.extends.hash, path: ['poses', index, 'extends'], entry: entry.id }] : [];
  });
};

/** Whole poses, each under the hash of its content. */
export type PosesByHash = ReadonlyMap<ContentHash, PoseSpec>;

export const byHash = async (poses: readonly PoseSpec[]): Promise<PosesByHash> =>
  new Map(await Promise.all(poses.map(async (pose) => [await contentHash(pose), pose] as const)));

/** The poses of the file, and for a sheet also those it carries: the base of a variation in it can be one of them. */
export const posesFor = async (document: OwnDocument, inFile: PosesByHash): Promise<PosesByHash> => {
  if (document.kind !== 'sheet') return inFile;
  return new Map([...inFile, ...await byHash(document.poses.flatMap((entry) => (isWhole(entry) ? [asPose(entry)] : [])))]);
};

export const findExact = ({ id, hash }: Pick<Reference, 'id' | 'hash'>, poses: PosesByHash): PoseSpec | undefined => {
  const pose = hash === undefined ? undefined : poses.get(hash);
  return pose?.id === id ? pose : undefined;
};

const wholeHash = async (variation: VariationSpec, poses: PosesByHash): Promise<ContentHash | undefined> => {
  const base = findExact(variation.extends, poses);
  return base === undefined ? undefined : contentHash(applyVariation(base, variation));
};

const sheetHash = async (sheet: SheetSpec, poses: PosesByHash): Promise<ContentHash | undefined> => {
  const used = new Set(usedPoseIds(sheet));
  const pins = await Promise.all(sheet.poses.filter(({ id }) => used.has(id)).map(async (entry) => {
    if (isWhole(entry)) return entry;
    const hash = isPin(entry) ? entry.hash : await wholeHash(asPose(entry), poses);
    return hash === undefined ? undefined : { id: entry.id, hash };
  }));
  return pins.includes(undefined) ? undefined : contentHash({ ...sheet, poses: pins.filter((pin) => pin !== undefined) });
};

/** The hash of a document. Nothing when it hangs on a pose that is not at hand: whoever has that one finds out. */
export const hashWith = async (document: OwnDocument, poses: PosesByHash): Promise<ContentHash | undefined> => {
  if (document.kind === 'sheet') return sheetHash(document, poses);
  return document.kind === 'pose' && isVariation(document) ? wholeHash(document, poses) : contentHash(document);
};
