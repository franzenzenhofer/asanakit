import { files } from '@franzenzenhofer/asanakit-library';
import { buildWholeLibrary, contentHash, packSheet, serializeSheet, type BuiltLibrary, type ContentHash, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import type { Source } from './work.js';

/** A pose with its content hash, so that nobody has to compute it again. */
export interface HashedPose {
  readonly pose: PoseSpec;
  readonly hash: ContentHash;
}

let built: BuiltLibrary | undefined;

/** It cannot change while the page is open, so it is read once. */
export const bundledLibrary = (): BuiltLibrary => (built ??= buildWholeLibrary(files, 'the bundled library'));

const hashPoses = (): Promise<readonly HashedPose[]> =>
  Promise.all([...bundledLibrary().poses.values()].map(async (pose) => ({ pose, hash: await contentHash(pose) })));

let hashing: Promise<readonly HashedPose[]> | undefined;

/** The bundled asanas, hashed once. */
export const libraryPoses = (): Promise<readonly HashedPose[]> => (hashing ??= hashPoses());

/**
 * A bundled sheet as it can be opened in a session. Its file only names its asanas, which means something among the files of
 * the library alone. Here every one is pinned by its hash.
 */
export const librarySheet = async (id: string): Promise<Source | undefined> => {
  const library = bundledLibrary();
  const sheet = library.sheets.get(id);
  return sheet === undefined ? undefined : { text: serializeSheet(await packSheet(sheet, 'pins', library)) };
};
