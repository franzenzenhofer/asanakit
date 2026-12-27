import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { basename } from 'node:path';
import {
  type AnyPose,
  type BuiltLibrary,
  buildWholeLibrary,
  FormatError,
  isDocumentFile,
  isLibraryFile,
  isVariation,
  parseAnyPose,
  placesIn,
  type LibraryFile,
  type LibraryProblem,
  type PoseSpec,
  readLibrary,
  resolveVariation,
} from '@franzenzenhofer/asanakit-engine';
import { files as bundledFiles } from '@franzenzenhofer/asanakit-library';
import { noteInput, readInputText } from './inputs.js';
import { oldBase } from './old-drawings.js';

/** The library that ships with asanakit. */
export const bundledLibrary = (): BuiltLibrary => {
  const { resolve } = createRequire(import.meta.url);
  for (const { path } of bundledFiles) noteInput(resolve(`@franzenzenhofer/asanakit-library/poses/${path}`));
  return buildWholeLibrary(bundledFiles, 'the bundled library');
};

/** A pose file that was read, and whose variation may still need its base. */
export interface PoseFile {
  readonly name: string;
  readonly text: string;
  readonly pose: AnyPose;
}

export const readPoseFile = async (path: string): Promise<PoseFile> => {
  const [name, text] = [basename(path), await readInputText(path, basename(path))];
  return { name, text, pose: parseAnyPose(text, name) };
};

/** The whole pose of a file. The base of a variation comes from this library, or else from the published versions, in the one it names. */
export const wholePoseOf = async ({ name, text, pose }: PoseFile, library: BuiltLibrary): Promise<PoseSpec> => {
  if (!isVariation(pose)) return pose;
  return resolveVariation(pose, { library: library.posesAsWritten, versions: await oldBase(pose) }, { name, locate: placesIn(text) });
};

/**
 * One pose from a file. The base of a variation is looked up in the library given here, or else in the bundled one. When it has
 * changed since, the published version that the variation names is taken, and when there is none, that is an error.
 */
export const loadPoseFile = async (path: string, library?: BuiltLibrary): Promise<PoseSpec> => {
  const file = await readPoseFile(path);
  if (!isVariation(file.pose)) return file.pose;
  return wholePoseOf(file, library ?? bundledLibrary());
};

/** Every file below a folder. The paths go on from the one that was given: made shorter, it could lead to another folder. */
const walk = async (dir: string): Promise<string[]> => {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const full = `${dir.replace(/\/+$/, '')}/${entry.name}`;
      return entry.isDirectory() ? walk(full) : [full];
    }),
  );
  return files.flat();
};

const MAY_HOLD_DOCUMENTS = /\.(ya?ml|json)$/;

/** A document that does not say in its name what it is. A library that passed over it in silence would lack what it holds. */
const isMisnamed = async (path: string): Promise<boolean> => {
  if (isLibraryFile(path) || !MAY_HOLD_DOCUMENTS.test(path)) return false;
  // Only a search, so a file that is somebody else's may be in any encoding.
  const text = (await readFile(path)).toString('utf8');
  return text.includes('asanakit') && isDocumentFile(text);
};

/** The text of every file, or one error with all that are none. */
const filesOf = async (paths: readonly string[], root: string): Promise<LibraryFile[]> => {
  const files: LibraryFile[] = [];
  const problems: LibraryProblem[] = [];
  for (const path of paths) {
    try {
      files.push({ path, text: await readInputText(path) });
    } catch (error) {
      if (!(error instanceof FormatError)) throw error;
      problems.push(...error.problems.map((problem) => ({ ...problem, file: path })));
    }
  }
  if (problems.length > 0) throw new FormatError(root, problems);
  return files;
};

/** Load every pose and sheet under a directory. Any problem is an error that lists all of them, a document under another name too. */
export const loadLibrary = async (root: string): Promise<BuiltLibrary> => {
  const all = (await walk(root)).sort();
  const misnamed = await Promise.all(all.map(isMisnamed));
  return readLibrary(await filesOf(all.filter((path, index) => isLibraryFile(path) || misnamed[index] === true), root), root);
};
