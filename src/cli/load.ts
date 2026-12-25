import { readdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import {
  type BuiltLibrary,
  buildWholeLibrary,
  isLibraryFile,
  type Library,
  parsePose,
  parseSequence,
  parseSheet,
  type PoseSpec,
  type SequenceSpec,
  type SheetSpec,
} from '@franzenzenhofer/asanakit-engine';
import { files as bundledFiles } from '@franzenzenhofer/asanakit-library';

export const loadPoseFile = async (path: string): Promise<PoseSpec> =>
  parsePose(await readFile(path, 'utf8'), basename(path));

export const loadSequenceFile = async (path: string): Promise<SequenceSpec> =>
  parseSequence(await readFile(path, 'utf8'), basename(path));

export const loadSheetFile = async (path: string): Promise<SheetSpec> =>
  parseSheet(await readFile(path, 'utf8'), basename(path));

/** The library that ships with asanakit. */
export const bundledLibrary = (): BuiltLibrary => buildWholeLibrary(bundledFiles, 'the bundled library');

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

/** Load every pose and sequence under a directory. Any problem is an error that lists all of them. */
export const loadLibrary = async (root: string): Promise<Library> => {
  const paths = (await walk(root)).filter(isLibraryFile).sort();
  const files = await Promise.all(paths.map(async (path) => ({ path, text: await readFile(path, 'utf8') })));
  return buildWholeLibrary(files, root);
};
