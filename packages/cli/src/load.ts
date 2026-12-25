import { readdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import {
  type AnyPose,
  type BuiltLibrary,
  buildWholeLibrary,
  FormatError,
  isLibraryFile,
  isVariation,
  parseAnyPose,
  placesIn,
  type PoseSpec,
  readLibrary,
  type ResolvedVariation,
  resolveVariation,
} from '@franzenzenhofer/asanakit-engine';
import { files as bundledFiles } from '@franzenzenhofer/asanakit-library';

/** The library that ships with asanakit. */
export const bundledLibrary = (): BuiltLibrary => buildWholeLibrary(bundledFiles, 'the bundled library');

/** A pose file that was read, and whose variation may still need its base. */
export interface PoseFile {
  readonly name: string;
  readonly text: string;
  readonly pose: AnyPose;
}

export const readPoseFile = async (path: string): Promise<PoseFile> => {
  const [name, text] = [basename(path), await readFile(path, 'utf8')];
  return { name, text, pose: parseAnyPose(text, name) };
};

/** The whole pose of a file. The base of a variation comes from this library. */
export const wholePoseOf = async ({ name, text, pose }: PoseFile, library: BuiltLibrary): Promise<ResolvedVariation> => {
  if (!isVariation(pose)) return { pose, problems: [] };
  return resolveVariation(pose, { library: library.posesAsWritten }, { name, locate: placesIn(text) });
};

/**
 * One pose from a file. The base of a variation is looked up in the library given here, or else in the bundled one, and
 * a base that has changed since is an error.
 */
export const loadPoseFile = async (path: string, library?: BuiltLibrary): Promise<PoseSpec> => {
  const file = await readPoseFile(path);
  if (!isVariation(file.pose)) return file.pose;
  const { pose, problems } = await wholePoseOf(file, library ?? bundledLibrary());
  if (problems.length > 0) throw new FormatError(file.name, problems);
  return pose;
};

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
export const loadLibrary = async (root: string): Promise<BuiltLibrary> => {
  const paths = (await walk(root)).filter(isLibraryFile).sort();
  const files = await Promise.all(paths.map(async (path) => ({ path, text: await readFile(path, 'utf8') })));
  return readLibrary(files, root);
};
