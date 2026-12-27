/** Finds what a command names: a library, its poses, the steps of its sheets. */
import { stat } from 'node:fs/promises';
import {
  type BuiltLibrary, type ExpandedStep, expandSheet, isPin, isVariation, type Library, type PoseSpec, type SheetSpec,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary, loadLibrary, type PoseFile, readPoseFile, wholePoseOf } from './load.js';
import { newerBase } from './old-drawings.js';

let cached: BuiltLibrary | null = null;

export const library = async (root?: string): Promise<BuiltLibrary> => {
  if (root !== undefined) return loadLibrary(root);
  cached ??= bundledLibrary();
  return cached;
};

const isFile = async (path: string): Promise<boolean> => {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
};

const poseNamed = (lib: Library, id: string): PoseSpec => {
  const pose = lib.poses.get(id);
  if (pose !== undefined) return pose;
  const known = [...lib.poses.keys()].slice(0, 8).join(', ');
  throw new Error(`No pose file or library id "${id}". Try: ${known}... (run "asanakit list")`);
};

/** What a pose reference names: a file, which is read, or else an id of the library. */
type Named = PoseFile | string;

/**
 * A pose reference is either a path to a .pose.yaml file or an id in the library.
 * Files win, so a local override never silently resolves to a built-in.
 */
const named = (refs: readonly string[]): Promise<Named[]> =>
  Promise.all(refs.map(async (ref) => (await isFile(ref) ? readPoseFile(ref) : ref)));

/** A variation is drawn with the base it names. That there is a newer one is said beside the result: the pipe gets only the result. */
const poseFrom = async (lib: BuiltLibrary, ref: Named): Promise<PoseSpec> => {
  if (typeof ref === 'string') return poseNamed(lib, ref);
  const pose = await wholePoseOf(ref, lib);
  for (const message of await newerBase(ref.pose, lib)) process.stderr.write(`asanakit: ${ref.name}: ${message}\n`);
  return pose;
};

const posesFrom = (lib: BuiltLibrary, refs: readonly Named[]): Promise<PoseSpec[]> =>
  Promise.all(refs.map((ref) => poseFrom(lib, ref)));

/** Without an id or a variation no library is read, and naming one is a mistake. */
export const resolvePoses = async (refs: readonly string[], libRoot?: string): Promise<PoseSpec[]> => {
  const found = await named(refs);
  const whole = found.flatMap((ref) => (typeof ref === 'string' || isVariation(ref.pose) ? [] : [ref.pose]));
  if (whole.length < found.length) return posesFrom(await library(libRoot), found);
  if (libRoot !== undefined) throw new Error(`--lib: no effect on ${refs.join(', ')}, because a pose file is read as it is`);
  return whole;
};

/** A sheet looks into a library for the poses it only names, for the bases of variations, and for counterposes. */
export const checkLibraryUsed = ({ poses }: SheetSpec, path: string, libRoot?: string): void => {
  if (libRoot === undefined || poses.some((entry) => isPin(entry) || isVariation(entry) || entry.counterposes.length > 0)) return;
  throw new Error(`--lib: no effect on ${path}, because it carries every pose whole`);
};

export const resolvePose = async (ref: string, libRoot?: string): Promise<PoseSpec> => {
  const [pose] = await resolvePoses([ref], libRoot);
  return pose as PoseSpec;
};

/** The poses that a command names one by one or, with `--all`, not at all. */
export const chosenPoses = async (
  refs: readonly string[],
  { all, lib }: { readonly all?: boolean; readonly lib?: string },
): Promise<PoseSpec[]> => (all === true ? [...(await library(lib)).poses.values()] : resolvePoses(refs, lib));

interface PosesInLibrary {
  readonly poses: readonly PoseSpec[];
  readonly library: Library;
}

/** The poses to check, all of the library when none is named, with the library their counterposes are looked up in. */
export const posesToLint = async (refs: readonly string[], libRoot?: string): Promise<PosesInLibrary> => {
  const lib = await library(libRoot);
  return { poses: refs.length === 0 ? [...lib.poses.values()] : await posesFrom(lib, await named(refs)), library: lib };
};

const sheetNamed = (lib: Library, id: string): SheetSpec => {
  const sheet = lib.sheets.get(id);
  if (sheet === undefined) throw new Error(`No sheet "${id}" in the library. Known: ${[...lib.sheets.keys()].join(', ')}`);
  return sheet;
};

export const stepsOfSheet = async (id: string, libRoot?: string): Promise<ExpandedStep[]> =>
  expandSheet(sheetNamed(await library(libRoot), id));
