import { readdir, readFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLibrary, isLibraryFile, type Library } from '../library/index.js';
import {
  parsePose,
  parseSequence,
  parseSheet,
  PoseParseError,
  type PoseSpec,
  type SequenceSpec,
  type SheetSpec,
} from '@franzenzenhofer/asanakit-engine';

export const loadPoseFile = async (path: string): Promise<PoseSpec> =>
  parsePose(await readFile(path, 'utf8'), basename(path));

export const loadSequenceFile = async (path: string): Promise<SequenceSpec> =>
  parseSequence(await readFile(path, 'utf8'), basename(path));

export const loadSheetFile = async (path: string): Promise<SheetSpec> =>
  parseSheet(await readFile(path, 'utf8'), basename(path));

/** A library and the folder it was read from. */
export interface LoadedLibrary extends Library {
  readonly root: string;
}

/** The pose data ships beside src and dist, not inside them; this file sits two levels below the root in both. */
export const bundledLibraryPath = (): string => resolve(dirname(fileURLToPath(import.meta.url)), '../../poses');

const walk = async (dir: string): Promise<string[]> => {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const full = join(dir, entry.name);
      return entry.isDirectory() ? walk(full) : [full];
    }),
  );
  return files.flat();
};

/**
 * Load every pose and sequence under a directory. Any problem is a hard error
 * that lists all of them: a library with two `trikonasana` entries is a library
 * you cannot trust.
 */
export const loadLibrary = async (root: string = bundledLibraryPath()): Promise<LoadedLibrary> => {
  const paths = (await walk(root)).filter(isLibraryFile).sort();
  const files = await Promise.all(paths.map(async (path) => ({ path, text: await readFile(path, 'utf8') })));
  const { poses, sequences, problems } = buildLibrary(files);
  if (problems.length > 0) {
    throw new PoseParseError(root, problems.map(({ path, message }) => `${path}: ${message}`));
  }
  return { poses, sequences, root };
};
