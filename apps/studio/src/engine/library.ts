import { files } from '@franzenzenhofer/asanakit-library';
import { buildWholeLibrary, contentHash, type ContentHash, type PoseSpec } from '@franzenzenhofer/asanakit-engine';

/** A pose with its content hash, so that nobody has to compute it again. */
export interface HashedPose {
  readonly pose: PoseSpec;
  readonly hash: ContentHash;
}

const readPoses = (): Promise<readonly HashedPose[]> => {
  const { poses } = buildWholeLibrary(files, 'the bundled library');
  return Promise.all([...poses.values()].map(async (pose) => ({ pose, hash: await contentHash(pose) })));
};

let reading: Promise<readonly HashedPose[]> | undefined;

/** The bundled asanas. They cannot change while the page is open, so they are read and hashed once. */
export const libraryPoses = (): Promise<readonly HashedPose[]> => (reading ??= readPoses());
