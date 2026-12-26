import {
  applyVariation, completePose, contentHash, FORMAT_VERSION, FormatError, isPin, isVariation, isWhole, problemOf, usedPoseIds, withoutLines,
  type AnyPose, type ContentHash, type EmbeddedPoseInput, type Fault, type Path, type PoseEntryInput, type PoseSpec, type Problem, type SheetSpecInput,
} from '../format/index.js';
import { counterposeProblems } from './counterposes.js';
import { carriedPoses, type PoseShelf } from './resolve.js';
import { stepProblems } from './step-problems.js';
import type { ReadFrom } from './variation.js';

/*
 * The border behind which every sheet carries its poses whole. Its list may name a pose, or the base of a variation; both
 * are found in the same way, and what is not found, or is not the one that was meant, is an error. Nothing is drawn in its place.
 */

/** The poses of a library: whole, and as their files say them, because a variation cannot be a base. */
export interface PoseLibrary {
  readonly poses: PoseShelf;
  readonly posesAsWritten: PoseShelf<AnyPose>;
  /**
   * Other versions of its poses, whole, such as the drawings from before a change. They count only where a document names one by
   * its hash. The caller brings those that `missingVersions` lists; more may be in here.
   */
  readonly versions?: readonly PoseSpec[];
}

/** What an entry of the list names and does not carry. */
export interface Reference {
  readonly as: 'pose' | 'base';
  readonly id: string;
  readonly hash?: ContentHash | undefined;
  /** The way to the map with this id and hash. */
  readonly path: Path;
}

/** `path` leads to the entry. */
export const referenceOf = (entry: PoseEntryInput, path: Path): Reference | undefined => {
  if (isPin(entry)) return { as: 'pose', id: entry.id, hash: entry.hash, path };
  if (isVariation(entry)) return { as: 'base', ...entry.extends, path: [...path, 'extends'] };
  return undefined;
};

const referencesOf = ({ poses = [] }: SheetSpecInput): (Reference | undefined)[] =>
  poses.map((entry, index) => referenceOf(entry, ['poses', index]));

/** The pose that was found, or what is wrong and at which key of the reference. */
type Look = { readonly pose: PoseSpec } | { readonly fault: Fault; readonly at: readonly ('id' | 'hash')[] };

/** Every pose with the id. A base can be in the sheet itself: a sheet travels, and the reader may not have it. */
const candidates = ({ as, id }: Reference, sheet: Pick<SheetSpecInput, 'poses'>, library: PoseLibrary): AnyPose[] => {
  const found = as === 'pose' ? [library.poses.get(id)] : [carriedPoses(sheet)(id), library.posesAsWritten.get(id)];
  return found.filter((pose) => pose !== undefined);
};

/** By the id alone, as among the files of one library. */
const lookUp = ({ as, id }: Reference, [pose]: readonly AnyPose[]): Look => {
  if (pose === undefined) return { fault: as === 'pose' ? { code: 'unknown-pose', pose: id } : { code: 'unknown-base', base: id }, at: ['id'] };
  return isVariation(pose) ? { fault: { code: 'base-is-variation', base: id, itsBase: pose.extends.id }, at: ['id'] } : { pose };
};

const notPinned = ({ as, id }: Reference, found: ContentHash): Fault =>
  (as === 'pose' ? { code: 'pose-not-pinned', pose: id, found } : { code: 'base-not-pinned', base: id, found });

const changed = ({ as, id }: Reference, hash: ContentHash, found: ContentHash): Fault =>
  (as === 'pose' ? { code: 'pose-changed', pose: id, hash, found } : { code: 'base-changed', base: id, hash, found });

/** By the id and the hash: only the exact pose that was meant is the right one. */
export const lookUpExact = async (reference: Reference, poses: readonly AnyPose[]): Promise<Look> => {
  const whole = poses.flatMap((pose) => (isVariation(pose) ? [] : [pose]));
  const hashes = await Promise.all(whole.map((pose) => contentHash(pose)));
  const pose = whole[hashes.findIndex((hash) => hash === reference.hash)];
  if (pose !== undefined) return { pose };
  const first = lookUp(reference, poses);
  if ('fault' in first) return first;
  const found = await contentHash(first.pose);
  return reference.hash === undefined
    ? { fault: notPinned(reference, found), at: [] }
    : { fault: changed(reference, reference.hash, found), at: ['hash'] };
};

/** The exact pose that is meant, in the sheet itself, in the library or among the other versions of its poses. */
export const lookUpIn = (reference: Reference, sheet: Pick<SheetSpecInput, 'poses'>, library: PoseLibrary): Promise<Look> =>
  lookUpExact(reference, [...candidates(reference, sheet, library), ...(library.versions ?? []).filter(({ id }) => id === reference.id)]);

const lookUpAll = (references: readonly (Reference | undefined)[], sheet: SheetSpecInput, library: PoseLibrary): Promise<(Look | undefined)[]> =>
  Promise.all(references.map(async (reference) => (reference === undefined ? undefined : lookUpIn(reference, sheet, library))));

const problemsIn = (looks: readonly (Look | undefined)[], references: readonly (Reference | undefined)[], { locate }: ReadFrom): Problem[] =>
  references.flatMap((reference, index) => {
    const look = looks[index];
    return reference !== undefined && look !== undefined && 'fault' in look ? [problemOf(look.fault, locate([...reference.path, ...look.at]))] : [];
  });

const wholeEntry = (entry: PoseEntryInput, look: Look | undefined): PoseEntryInput => {
  if (look === undefined || 'fault' in look) return entry;
  if (!isVariation(entry)) return look.pose;
  return completePose(applyVariation(look.pose, { ...entry, asanakit: FORMAT_VERSION, kind: 'pose' }));
};

export interface ResolvedSheet<Sheet extends SheetSpecInput> {
  /** The same sheet with every pose whole that a step names. */
  readonly sheet: Sheet;
  /** What is wrong and keeps nothing from being drawn: a counterpose nobody has, or an entry that no step names. */
  readonly problems: readonly Problem[];
}

/** A pose that was only named is not judged: that is for the library it comes from. */
const counterposesOf = ({ poses = [] }: SheetSpecInput, sheet: SheetSpecInput, library: PoseLibrary, { locate }: ReadFrom): Problem[] => {
  const find = carriedPoses(sheet);
  return poses.flatMap((entry, index) => {
    const pose = isPin(entry) ? undefined : find(entry.id);
    if (pose === undefined) return [];
    return counterposeProblems(pose, (id) => find(id) ?? library.poses.get(id), (path) => locate(['poses', index, ...path]));
  });
};

const putTogether = <Sheet extends SheetSpecInput>(sheet: Sheet, looks: readonly (Look | undefined)[], library: PoseLibrary, from: ReadFrom): ResolvedSheet<Sheet> => {
  const { poses = [] } = sheet;
  const used = new Set(usedPoseIds(sheet));
  const refuse = (problems: readonly Problem[]): void => {
    if (problems.length > 0) throw new FormatError(from.name, problems);
  };
  const wrongAt = (isUsed: (id: string) => boolean): Problem[] =>
    problemsIn(looks, poses.map((entry, index) => (isUsed(entry.id) ? referenceOf(entry, ['poses', index]) : undefined)), from);
  refuse(wrongAt((id) => used.has(id)));
  const whole: Sheet = { ...sheet, poses: poses.map((entry, index) => wholeEntry(entry, looks[index])) };
  refuse(stepProblems(whole, carriedPoses(whole), from.locate));
  return { sheet: whole, problems: [...wrongAt((id) => !used.has(id)), ...counterposesOf(sheet, whole, library, from)] };
};

/**
 * The sheet with every pose it names put in, and every variation put together with its base. A pose and a base count only
 * with exactly the hash the sheet says. What keeps the sheet from being drawn is an error that lists all of it.
 */
export const resolveSheet = async <Sheet extends SheetSpecInput>(
  sheet: Sheet, library: PoseLibrary, from: ReadFrom = { name: `Sheet "${sheet.id}"`, locate: withoutLines },
): Promise<ResolvedSheet<Sheet>> => {
  const looks = await lookUpAll(referencesOf(sheet), sheet, library);
  return putTogether(sheet, looks, library, from);
};

/** The same for a sheet of this very library, which changes together with its poses: they are found by their ids, at once. */
export const resolveInLibrary = <Sheet extends SheetSpecInput>(sheet: Sheet, library: PoseLibrary, from: ReadFrom): ResolvedSheet<Sheet> => {
  const looks = referencesOf(sheet).map((reference) =>
    (reference === undefined ? undefined : lookUp(reference, candidates(reference, sheet, library))));
  return putTogether(sheet, looks, library, from);
};

/** Every pose or base that the sheet names by a hash, and that has another one in the library. */
export const changedReferences = async (sheet: SheetSpecInput, library: PoseLibrary, from: ReadFrom): Promise<Problem[]> => {
  const references = referencesOf(sheet).map((reference) => (reference?.hash === undefined ? undefined : reference));
  const looks = await lookUpAll(references, sheet, library);
  return problemsIn(looks, references, from);
};

/** An entry of the list with what it means. */
export interface FoundEntry {
  readonly entry: PoseEntryInput;
  /** The pose written out. */
  readonly whole: EmbeddedPoseInput;
  /** Of a variation: the pose it was made from. */
  readonly base?: PoseSpec;
}

/** Looks up these entries of the list, and leaves out all others. What cannot be found is one error that lists all of it. */
export const findEntries = async (sheet: SheetSpecInput, library: PoseLibrary, isWanted: (entry: PoseEntryInput) => boolean): Promise<FoundEntry[]> => {
  const { poses = [] } = sheet;
  const references = poses.map((entry, index) => (isWanted(entry) ? referenceOf(entry, ['poses', index]) : undefined));
  const looks = await lookUpAll(references, sheet, library);
  const from = { name: `Sheet "${sheet.id}"`, locate: withoutLines };
  const problems = problemsIn(looks, references, from);
  if (problems.length > 0) throw new FormatError(from.name, problems);
  return poses.flatMap((entry, index): FoundEntry[] => {
    const look = looks[index];
    const whole = wholeEntry(entry, look);
    // Of the wanted ones every entry is whole now: what was not found has ended in the error above.
    if (!isWanted(entry) || !isWhole(whole)) return [];
    return [{ entry, whole, ...(isVariation(entry) && look !== undefined && 'pose' in look ? { base: look.pose } : {}) }];
  });
};
