/** The entry for Node, which can read the files that come with the package. */
import { readFile } from 'node:fs/promises';
import { revisionPath } from './revisions.js';

const isMissing = (error: unknown): boolean => error instanceof Error && 'code' in error && error.code === 'ENOENT';

/** The same as `getRevision` for a caller who has more to say about a version that is not there: it gives `undefined`. */
export const findRevision = async (hash: string): Promise<string | undefined> => {
  try {
    return await readFile(new URL(`../${revisionPath(hash)}`, import.meta.url), 'utf8');
  } catch (error) {
    if (isMissing(error)) return undefined;
    throw error;
  }
};

/** The text of the version of a pose with this content hash: a whole pose, also when the library says it as a variation. */
export const getRevision = async (hash: string): Promise<string> => {
  const text = await findRevision(hash);
  if (text === undefined) throw new Error(`The library has no version of a pose with the hash ${hash}`);
  return text;
};
