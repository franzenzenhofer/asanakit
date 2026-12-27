/** The files that this run reads, so that no command writes over one of them. */
import { readFile } from 'node:fs/promises';
import { textOfFile } from '@franzenzenhofer/asanakit-engine';

/**
 * Kept where files are read and not listed by each command: a command that forgot a file in its list would destroy it. A
 * command line runs once, so no path has to leave the list again.
 */
const read = new Set<string>();

/** For a file that something else reads for us. */
export const noteInput = (path: string): void => {
  read.add(path);
};

/** The paths of all files that were read, as they were given: a path that is made shorter can lead to another file, see `fileBehind`. */
export const inputs = (): readonly string[] => [...read];

export const readInput = async (path: string): Promise<Buffer> => {
  noteInput(path);
  return readFile(path);
};

/** Every text a command reads comes from here, so none is read that is not UTF-8. */
export const readInputText = async (path: string, name = path): Promise<string> => textOfFile(await readInput(path), name);
