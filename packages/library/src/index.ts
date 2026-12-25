/**
 * What `@franzenzenhofer/asanakit-library` is while this repository is developed:
 * the files as they are on disk now. A consumer gets `dist/index.js` instead,
 * which `scripts/build-index.ts` writes with the same list as plain text in it.
 */
import { readFiles } from './read-files.js';

/** One pose or sequence file: its path below `poses/`, and what it says. */
export interface LibraryFile {
  readonly path: string;
  readonly text: string;
}

/** Every bundled file, sorted by path. */
export const files: readonly LibraryFile[] = readFiles();
