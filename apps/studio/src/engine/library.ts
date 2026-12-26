import { files } from '@franzenzenhofer/asanakit-library';
import { buildWholeLibrary, contentHash, serializeSheet, type BuiltLibrary, type ContentHash, type PoseEntryInput, type PosePin, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { openShelf, type Shelf } from './shelf.js';
import type { Source } from './work.js';

/** A pose with its content hash, so that nobody has to compute it again. */
export interface HashedPose {
  readonly pose: PoseSpec;
  readonly hash: ContentHash;
}

let shelf: Shelf | undefined;

/** The bundled asanas and sheets, for a page that needs a few of them. */
export const libraryShelf = (): Shelf => (shelf ??= openShelf(files));

let built: BuiltLibrary | undefined;

/** All of it, for a page that shows all of it. It cannot change while the page is open, so it is read once. */
export const bundledLibrary = (): BuiltLibrary => (built ??= buildWholeLibrary(files, 'the bundled library'));

const hashPoses = (): Promise<readonly HashedPose[]> =>
  Promise.all([...bundledLibrary().poses.values()].map(async (pose) => ({ pose, hash: await contentHash(pose) })));

let hashing: Promise<readonly HashedPose[]> | undefined;

/** The bundled asanas, hashed once. */
export const libraryPoses = (): Promise<readonly HashedPose[]> => (hashing ??= hashPoses());

/** Every bundled sheet names asanas of the library and carries none of its own: a test holds it to that. */
const pinned = async ({ id }: PoseEntryInput): Promise<PosePin> => ({ id, hash: await contentHash(libraryShelf().poses.get(id) as PoseSpec) });

/**
 * A bundled sheet as it can be opened in a session. Its file only names its asanas, which means something among the files of
 * the library alone. Here every one is pinned by its hash.
 */
export const librarySheet = async (id: string): Promise<Source | undefined> => {
  const sheet = libraryShelf().sheetAsWritten(id);
  if (sheet === undefined) return undefined;
  return { text: serializeSheet({ ...sheet, poses: await Promise.all(sheet.poses.map(pinned)) }) };
};
