import {
  contentHash, isPin, isVariation, usedPoseIds,
  type AnyPose, type ContentHash, type PoseEntryInput, type PoseSpec, type SheetSpecInput,
} from '../format/index.js';
import { lookUpIn, referenceOf, type PoseLibrary, type Reference } from './resolve-sheet.js';
import { samePose } from './same-pose.js';

/*
 * A sheet says by a hash which drawing of a pose it was made with, for a pin and for the base of a variation alike. So a new
 * drawing in the library changes no sheet; somebody is told of it, and says yes.
 */

/** A pose in exactly one version. */
export interface ExactPin {
  readonly id: string;
  readonly hash: ContentHash;
}

/** An entry of a sheet that was made with another drawing than the library has now. */
export interface OutdatedPin {
  /** The id of the entry. */
  readonly id: string;
  /** Whether the pose itself was redrawn, or the base that the entry is a variation of. */
  readonly as: 'pose' | 'base';
  /** The version the sheet was made with. */
  readonly hash: ContentHash;
  /** The pose as the library has it now: what `setPins` takes for a yes. */
  readonly pose: PoseSpec;
}

type ExactReference = Reference & ExactPin;

/** What the steps need and the list names by a hash, with the id of the entry that names it. */
const exactReferences = (sheet: SheetSpecInput): { readonly entry: string; readonly reference: ExactReference }[] => {
  const used = new Set(usedPoseIds(sheet));
  return (sheet.poses ?? []).filter(({ id }) => used.has(id)).flatMap((entry) => {
    const reference = referenceOf(entry, []);
    return reference?.hash === undefined ? [] : [{ entry: entry.id, reference: { ...reference, hash: reference.hash } }];
  });
};

/** The pose in the library now. For a base only one that can be a base: nobody could say yes to another. */
const presentOf = ({ as, id }: Reference, { poses, posesAsWritten }: PoseLibrary): PoseSpec | undefined => {
  if (as === 'pose') return poses.get(id);
  const written = posesAsWritten.get(id);
  return written === undefined || isVariation(written) ? undefined : written;
};

const NOTHING: PoseLibrary = { poses: new Map(), posesAsWritten: new Map() };

/**
 * Every pose of the sheet that has a newer drawing in the library, in the order of its list. The sheet stays as it is; `setPins`
 * takes the new ones. A pose that the sheet carries is its own, and so is a base that it carries; pack it with `pins` first to
 * have it compared too.
 */
export const outdatedPins = async (sheet: SheetSpecInput, library: PoseLibrary): Promise<OutdatedPin[]> => {
  const found = await Promise.all(exactReferences(sheet).map(async ({ entry, reference }): Promise<OutdatedPin[]> => {
    const pose = presentOf(reference, library);
    if (pose === undefined || await contentHash(pose) === reference.hash) return [];
    if (reference.as === 'base' && 'pose' in await lookUpIn(reference, sheet, NOTHING)) return [];
    return [{ id: entry, as: reference.as, hash: reference.hash, pose }];
  }));
  return found.flat();
};

/** Every version that the steps need and neither the sheet nor the library has, once each: what a caller has to fetch by its hash. */
export const missingVersions = async (sheet: SheetSpecInput, library: PoseLibrary): Promise<ExactPin[]> => {
  const found = await Promise.all(exactReferences(sheet).map(async ({ reference }) =>
    ('pose' in await lookUpIn(reference, sheet, library) ? [] : [{ id: reference.id, hash: reference.hash }])));
  return [...new Map(found.flat().map((pin) => [`${pin.id} ${pin.hash}`, pin])).values()];
};

const isSame = (a: AnyPose, b: AnyPose): boolean => a === b || (!isVariation(a) && !isVariation(b) && samePose(a, b));

const byId = (poses: readonly AnyPose[]): ReadonlyMap<string, AnyPose> => {
  const given = new Map<string, AnyPose>();
  for (const pose of poses) {
    const other = given.get(pose.id);
    if (other !== undefined && !isSame(other, pose)) throw new Error(`two different poses "${pose.id}" were given`);
    given.set(pose.id, pose);
  }
  return given;
};

/** A hash stands for a whole pose. */
const wholeHash = (pose: AnyPose): Promise<ContentHash> => {
  if (!isVariation(pose)) return contentHash(pose);
  throw new Error(`"${pose.id}" is a variation of "${pose.extends.id}": a pin of it, or a variation of it, needs the whole pose`);
};

/** The id of the given pose that this entry can take, its own before the one of its base. */
const takenBy = (entry: PoseEntryInput, given: ReadonlyMap<string, AnyPose>): AnyPose | undefined =>
  given.get(entry.id) ?? given.get(referenceOf(entry, [])?.id ?? '');

const withPose = async (entry: PoseEntryInput, pose: AnyPose): Promise<PoseEntryInput> => {
  if (isPin(entry)) return { ...entry, hash: await wholeHash(pose) };
  if (pose.id === entry.id || !isVariation(entry)) return pose;
  return { ...entry, extends: { ...entry.extends, hash: await wholeHash(pose) } };
};

/** A pose or an entry that nothing is done with is a mistake of the caller, who believes it was changed. */
const refuseUnused = (sheet: SheetSpecInput, given: ReadonlyMap<string, AnyPose>, only: readonly string[] | undefined): void => {
  const entries = (sheet.poses ?? []).filter(({ id }) => only?.includes(id) ?? true);
  const taken = new Map(entries.map((entry) => [entry.id, takenBy(entry, given)]));
  const uses = new Set(taken.values());
  for (const [id, pose] of given) {
    if (!uses.has(pose)) throw new Error(`the sheet "${sheet.id}" has no pose "${id}" to change${only === undefined ? '' : ` among ${only.join(', ')}`}`);
  }
  for (const id of only ?? []) {
    if (taken.get(id) === undefined) throw new Error(`none of the given poses is for the entry "${id}"`);
  }
};

/**
 * The sheet with these poses in place of the versions it had: the yes to a newer drawing, or to the new version of an own asana.
 * Each entry stays what it is: a pin gets the hash, a variation the hash of its new base, and a pose the sheet carries is
 * replaced by the one given. `only` lists the ids of the entries to change, when not all of them are meant.
 */
export const setPins = async <Sheet extends SheetSpecInput>(sheet: Sheet, poses: readonly AnyPose[], only?: readonly string[]): Promise<Sheet> => {
  const given = byId(poses);
  refuseUnused(sheet, given, only);
  const list = await Promise.all((sheet.poses ?? []).map(async (entry) => {
    const pose = (only?.includes(entry.id) ?? true) ? takenBy(entry, given) : undefined;
    return pose === undefined ? entry : withPose(entry, pose);
  }));
  return { ...sheet, poses: list };
};
