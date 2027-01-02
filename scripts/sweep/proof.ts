/**
 * The proof that a sweep which was shared out is whole. Every machine writes down the keys of its green results, and the last one works out
 * every key again and looks for it there. So a share that was cancelled, skipped or lost is missed, whatever its machine said about itself.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** What one check says about one asana or one sheet, and the key under which it is known. */
export interface Result {
  readonly file: string;
  readonly id: string;
  readonly key: string;
}

export const writeProof = (path: string, green: readonly Result[]): void => writeFileSync(path, green.map(({ key }) => `${key}\n`).join(''));

/** All keys in the files of a folder. Without the folder nothing is proven. */
const provenIn = (folder: string): ReadonlySet<string> =>
  new Set(existsSync(folder) ? readdirSync(folder).flatMap((name) => readFileSync(join(folder, name), 'utf8').split('\n')) : []);

export const unprovenIn = (folder: string, results: readonly Result[]): Result[] => {
  const proven = provenIn(folder);
  return results.filter(({ key }) => !proven.has(key));
};

/** So many of them are written out. A whole share would be hundreds of lines. */
const MOST_NAMED = 10;

/** Throws unless every result is proven. */
export const assertProven = (folder: string, results: readonly Result[]): void => {
  if (results.length === 0) throw new Error('There is nothing to prove: no check, no asana or no sheet was found.');
  const missing = unprovenIn(folder, results);
  if (missing.length === 0) return;
  const named = missing.slice(0, MOST_NAMED).map(({ file, id }) => `  ${id} in ${file}`).join('\n');
  throw new Error(`${missing.length} of ${results.length} results are not proven: a share of the sweep failed, was cancelled or is missing.\n${named}`);
};
