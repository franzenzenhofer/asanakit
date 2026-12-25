/** Finds what a command names: a library, its poses, the steps of its sequences. */
import { stat } from 'node:fs/promises';
import {
  type BuiltLibrary, type ExpandedStep, expandSequence, isVariation, type Library, type PoseSpec, type SequenceSpec,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary, loadLibrary, type PoseFile, readPoseFile, wholePoseOf } from './load.js';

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

/** A variation whose base has changed is still drawn, and that is said beside the result: the pipe gets only the result. */
const poseFrom = async (lib: BuiltLibrary, ref: Named): Promise<PoseSpec> => {
  if (typeof ref === 'string') return poseNamed(lib, ref);
  const { pose, problems } = await wholePoseOf(ref, lib);
  for (const { message } of problems) process.stderr.write(`asanakit: ${ref.name}: ${message}\n`);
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

const sequenceNamed = (lib: Library, id: string): SequenceSpec => {
  const sequence = lib.sequences.get(id);
  if (sequence === undefined) throw new Error(`Unknown sequence "${id}". Known: ${[...lib.sequences.keys()].join(', ')}`);
  return sequence;
};

export const stepsOfSequence = async (id: string, libRoot?: string): Promise<ExpandedStep[]> => {
  const lib = await library(libRoot);
  return expandSequence(sequenceNamed(lib, id), { library: lib.poses });
};
