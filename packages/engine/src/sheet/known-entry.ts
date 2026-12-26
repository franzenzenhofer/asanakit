import {
  applyVariation, contentHash, FORMAT_VERSION, FormatError, isPin, isVariation, problemOf,
  type ContentHash, type Path, type PoseEntryInput, type PoseSpec, type PoseSpecInput, type Problem, type SheetSpecInput,
} from '../format/index.js';
import { lookUpExact, referenceOf } from './look-up.js';
import { withExtensions } from './resolve-sheet.js';
import { carriedPoses } from './resolve.js';

/*
 * What an entry of the list `poses` means, while the sheet stays as it is written: a pin stays a pin and a variation a
 * variation, and still each can be compared with a whole pose. Two entries mean the same pose when their content hashes
 * are equal. A pin says its hash; a variation has the hash of its whole pose, so its base has to be found.
 */

export interface KnownEntry {
  readonly entry: PoseEntryInput;
  readonly hash: ContentHash;
  /** The pose written out, or why nobody has the one that this pin names. */
  readonly pose: PoseSpecInput | Problem;
  /** Of a variation. */
  readonly base?: PoseSpecInput;
}

/** A sheet, and poses that it names by a hash without carrying them: the bases of variations, and what pins mean. */
interface Surroundings {
  readonly sheet: SheetSpecInput;
  readonly atHand: readonly PoseSpec[];
}

const isProblem = (value: object): value is Problem => 'code' in value;

/** An entry with the version and the kind, which it may leave out inside a sheet. */
export const asDocument = <Entry extends object>(entry: Entry): Entry & Pick<PoseSpec, 'asanakit' | 'kind'> =>
  ({ ...entry, asanakit: FORMAT_VERSION, kind: 'pose' });

/** An entry that says only the hash of its pose, or the one of its base. */
const readReference = async (entry: PoseEntryInput, path: Path, { sheet, atHand }: Surroundings): Promise<KnownEntry | Problem | undefined> => {
  const reference = referenceOf(entry, path);
  if (reference === undefined) return undefined;
  // Only a base can be in the sheet itself: a pin says that the pose is not there.
  const carried = isPin(entry) ? undefined : carriedPoses(sheet)(reference.id);
  const look = await lookUpExact(reference, [carried, ...atHand].flatMap((pose) => (pose?.id === reference.id ? [pose] : [])));
  if ('fault' in look) {
    const problem = problemOf(look.fault, { path: [...reference.path, ...look.at] });
    return isPin(entry) && entry.hash !== undefined ? { entry, hash: entry.hash, pose: problem } : problem;
  }
  if (isPin(entry) || !isVariation(entry)) return { entry, pose: withExtensions(look.pose, entry), hash: await contentHash(look.pose) };
  const pose = applyVariation(look.pose, asDocument(entry));
  return { entry, pose, hash: await contentHash(pose), base: look.pose };
};

const readEntry = async (entry: PoseEntryInput, path: Path, around: Surroundings): Promise<KnownEntry | Problem> => {
  const read = await readReference(entry, path, around);
  if (read !== undefined) return read;
  const pose = asDocument(entry as PoseSpecInput);
  return { entry, pose, hash: await contentHash(pose) };
};

/** The entries of the sheet with these ids, in the order of its list. What cannot be known is one error that lists all of it. */
export const knownEntries = async (sheet: SheetSpecInput, ids: ReadonlySet<string>, atHand: readonly PoseSpec[]): Promise<KnownEntry[]> => {
  const readings = await Promise.all((sheet.poses ?? []).flatMap((entry, index) =>
    (ids.has(entry.id) ? [readEntry(entry, ['poses', index], { sheet, atHand })] : [])));
  const problems = readings.filter(isProblem);
  if (problems.length > 0) throw new FormatError(`Sheet "${sheet.id}"`, problems);
  return readings.flatMap((reading) => (isProblem(reading) ? [] : [reading]));
};

/** An entry that is not in the list of the sheet yet. */
export const newEntry = async (entry: PoseEntryInput, sheet: SheetSpecInput, atHand: readonly PoseSpec[]): Promise<KnownEntry> => {
  const reading = await readEntry(entry, [], { sheet, atHand });
  if (isProblem(reading)) throw new FormatError(entry.id, [reading]);
  return reading;
};

/** The whole pose, for what a hash alone cannot do. */
export const wholeOf = ({ entry, pose }: KnownEntry): PoseSpecInput => {
  if (isProblem(pose)) throw new FormatError(entry.id, [pose]);
  return pose;
};

/** The id of the pose in the list of this sheet that the entry is a variation of, if the sheet has that exact one. */
export const carriedBase = async (sheet: SheetSpecInput, entry: PoseEntryInput): Promise<string | undefined> => {
  if (isPin(entry) || !isVariation(entry)) return undefined;
  const { id, hash } = entry.extends;
  const pose = carriedPoses(sheet)(id);
  return pose !== undefined && (hash === undefined || hash === await contentHash(pose)) ? id : undefined;
};
