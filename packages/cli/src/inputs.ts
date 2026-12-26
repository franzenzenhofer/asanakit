/** The files that this run reads, so that no command writes over one of them. */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/**
 * Kept where files are read and not listed by each command: a command that forgot a file in its list would destroy it. A
 * command line runs once, so no path has to leave the list again.
 */
const read = new Set<string>();

/** For a file that something else reads for us. */
export const noteInput = (path: string): void => {
  read.add(resolve(path));
};

/** The absolute paths of all files that were read. */
export const inputs = (): readonly string[] => [...read];

export const readInput = async (path: string): Promise<Buffer> => {
  noteInput(path);
  return readFile(path);
};

export const readInputText = async (path: string): Promise<string> => (await readInput(path)).toString('utf8');
