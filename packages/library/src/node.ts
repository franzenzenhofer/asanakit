/** The entry for Node, which can read the files that come with the package. */
import { readFile } from 'node:fs/promises';
import { revisionPath } from './revisions.js';

const isMissing = (error: unknown): boolean => error instanceof Error && 'code' in error && error.code === 'ENOENT';

/** The text of the version of a pose with this content hash: a whole pose, also when the library says it as a variation. */
export const getRevision = async (hash: string): Promise<string> => {
  const file = new URL(`../${revisionPath(hash)}`, import.meta.url);
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    if (!isMissing(error)) throw error;
    throw new Error(`The library has no version of a pose with the hash ${hash}`, { cause: error });
  }
};
