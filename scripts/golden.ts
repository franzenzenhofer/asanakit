/**
 * The goldens: what the engine produces today, stored under tests/golden/.
 *
 *   npm run golden:update     store what the engine produces now
 *
 * This command is the only thing that writes them; the tests only compare. This
 * file says what is covered; each kind of golden has its own module beside it
 * that knows how to produce, compare and store it.
 */
import { join } from 'node:path';
import { bundledLibraryPath, loadLibrary } from '../src/library/index.js';
import type { PoseSpec } from '../src/model/index.js';
import {
  changesOf,
  describeChanges,
  mergeSkeletons,
  readSkeletons,
  solveSkeletons,
  writeSkeletons,
} from './golden-skeletons.js';

/** Every pose under poses/yoga: a new pose file is covered without being listed anywhere. */
export const goldenPoses = async (): Promise<PoseSpec[]> => {
  const library = await loadLibrary(join(bundledLibraryPath(), 'yoga'));
  return [...library.poses.values()];
};

const updateSkeletons = async (poses: readonly PoseSpec[]): Promise<string> => {
  const stored = await readSkeletons();
  const solved = solveSkeletons(poses);
  const changes = changesOf(stored, solved);
  await writeSkeletons(mergeSkeletons(stored, solved));
  return changes.length === 0 ? 'golden skeletons: nothing changed' : describeChanges(changes);
};

if (process.argv[1] === new URL(import.meta.url).pathname) {
  console.log(await updateSkeletons(await goldenPoses()));
}
