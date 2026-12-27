/** Which file a path really is. What a command reads and what it writes ask here, so both mean the same file. */
import { readlink, realpath, stat } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join } from 'node:path';

const nullIfMissing = (error: NodeJS.ErrnoException): null => {
  if (error.code === 'ENOENT') return null;
  throw error;
};

/**
 * Where a file will be that is not there yet, without a link on the way. The system goes through a link before it goes up
 * with `..`, and the functions of Node that shorten a path do not: so nothing is shortened here before its links are followed.
 */
const placeOfNew = async (path: string): Promise<string> => {
  const found = await realpath(path).catch(nullIfMissing);
  if (found !== null) return found;
  // A link to a file that is not there yet. Whoever writes to it makes the file.
  const target = await readlink(path).catch(nullIfMissing);
  if (target !== null) return placeOfNew(isAbsolute(target) ? target : `${dirname(path)}/${target}`);
  return join(await placeOfNew(dirname(path)), basename(path));
};

/** What is behind this name: a file on the disk, whatever its names are, or the place where a new one will be. */
export const fileBehind = async (path: string): Promise<string> => {
  const found = await stat(path, { bigint: true }).catch(nullIfMissing);
  return found === null ? placeOfNew(path) : `${found.dev}:${found.ino}`;
};
