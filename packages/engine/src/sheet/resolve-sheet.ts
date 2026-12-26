import {
  applyVariation, completePose, extensionsOf, FORMAT_VERSION, FormatError, isPin, isVariation, isWhole, problemOf, usedPoseIds, withoutLines,
  type EmbeddedPoseInput, type PoseEntryInput, type PoseSpec, type Problem, type SheetSpecInput,
} from '../format/index.js';
import { counterposeProblems } from './counterposes.js';
import { lookUpIn, referenceOf, type Look, type PoseLibrary, type Reference } from './look-up.js';
import { carriedPoses } from './resolve.js';
import { stepProblems } from './step-problems.js';
import type { ReadFrom } from './variation.js';

/*
 * The border behind which every sheet carries its poses whole. Its list may name a pose, or the base of a variation; both
 * are found in the same way, and what is not found, or is not the one that was meant, is an error. Nothing is drawn in its place.
 */

/** What each entry of the list names, if it names anything. */
export const referencesOf = ({ poses = [] }: Pick<SheetSpecInput, 'poses'>): (Reference | undefined)[] =>
  poses.map((entry, index) => referenceOf(entry, ['poses', index]));

const lookUpAll = (references: readonly (Reference | undefined)[], sheet: SheetSpecInput, library: PoseLibrary): Promise<(Look | undefined)[]> =>
  Promise.all(references.map(async (reference) => (reference === undefined ? undefined : lookUpIn(reference, sheet, library))));

const problemsIn = (looks: readonly (Look | undefined)[], references: readonly (Reference | undefined)[], { locate }: ReadFrom): Problem[] =>
  references.flatMap((reference, index) => {
    const look = looks[index];
    return reference !== undefined && look !== undefined && 'fault' in look ? [problemOf(look.fault, locate([...reference.path, ...look.at]))] : [];
  });

/** The same pose with what other programs have written beside its id. Without such a key it is the very same object. */
export const withExtensions = <Pose extends object>(pose: Pose, entry: PoseEntryInput): Pose => {
  const own = extensionsOf(entry);
  return Object.keys(own).length === 0 ? pose : { ...pose, ...own };
};

const wholeEntry = (entry: PoseEntryInput, look: Look | undefined): PoseEntryInput => {
  if (look === undefined || 'fault' in look) return entry;
  if (!isVariation(entry)) return withExtensions(look.pose, entry);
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

/**
 * The sheet with what was looked up for each entry of its list, in the order of `referencesOf`. What keeps it from being drawn
 * is an error that lists all of it.
 */
export const putTogether = <Sheet extends SheetSpecInput>(sheet: Sheet, looks: readonly (Look | undefined)[], library: PoseLibrary, from: ReadFrom): ResolvedSheet<Sheet> => {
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
