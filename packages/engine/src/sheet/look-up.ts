import {
  contentHash, isPin, isVariation, type AnyPose, type ContentHash, type Fault, type Path, type PoseEntryInput, type PoseSpec, type SheetSpecInput,
} from '../format/index.js';
import { carriedPoses, type PoseShelf } from './resolve.js';
import { samePose } from './same-pose.js';

/*
 * The one way to look a pose up that a document names: a pin of a sheet, or the base of a variation. A hash decides, and an
 * id never takes its place. By the id alone a pose is only found among the files of one library, which change together.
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

/** What a document names and does not carry. */
export interface Reference {
  readonly as: 'pose' | 'base';
  readonly id: string;
  readonly hash?: ContentHash | undefined;
  /** The way to the map with this id and hash. */
  readonly path: Path;
}

/** `path` leads to the entry of the list `poses`. */
export const referenceOf = (entry: PoseEntryInput, path: Path): Reference | undefined => {
  if (isPin(entry)) return { as: 'pose', id: entry.id, hash: entry.hash, path };
  if (isVariation(entry)) return { as: 'base', id: entry.extends.id, hash: entry.extends.hash, path: [...path, 'extends'] };
  return undefined;
};

/** The pose that was found, or what is wrong and at which key of the reference. */
export type Look = { readonly pose: PoseSpec } | { readonly fault: Fault; readonly at: readonly ('id' | 'hash')[] };

/** Every pose with the id. A base can be in the sheet itself: a sheet travels, and the reader may not have it. */
const candidates = ({ as, id }: Reference, sheet: Pick<SheetSpecInput, 'poses'>, library: PoseLibrary): AnyPose[] => {
  const found = as === 'pose' ? [library.poses.get(id)] : [carriedPoses(sheet)(id), library.posesAsWritten.get(id)];
  return found.filter((pose) => pose !== undefined);
};

/** The first one that can be meant by the id. */
export const lookUpById = ({ as, id }: Reference, [pose]: readonly AnyPose[]): Look => {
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
  const first = lookUpById(reference, poses);
  if ('fault' in first) return first;
  const found = await contentHash(first.pose);
  return reference.hash === undefined
    ? { fault: notPinned(reference, found), at: [] }
    : { fault: changed(reference, reference.hash, found), at: ['hash'] };
};

/** The exact pose that is meant, in the sheet itself, in the library or among the other versions of its poses. */
export const lookUpIn = (reference: Reference, sheet: Pick<SheetSpecInput, 'poses'>, library: PoseLibrary): Promise<Look> =>
  lookUpExact(reference, [...candidates(reference, sheet, library), ...(library.versions ?? []).filter(({ id }) => id === reference.id)]);

const isSame = (a: AnyPose, b: AnyPose): boolean => !isVariation(a) && !isVariation(b) && samePose(a, b);

/**
 * For a file of this very library, at once. It may leave the hash out, as long as the id can mean one pose only. A hash cannot be
 * compared at once, so one that is given is refused: to find the pose by its id instead would be to ignore it.
 */
export const lookUpAtOnce = (reference: Reference, sheet: Pick<SheetSpecInput, 'poses'>, library: PoseLibrary): Look => {
  const { id, hash } = reference;
  if (hash !== undefined) return { fault: { code: 'hash-not-compared', id }, at: ['hash'] };
  const found = candidates(reference, sheet, library);
  const [first, second] = found;
  if (first !== undefined && second !== undefined && !isSame(first, second)) return { fault: { code: 'which-version', kind: 'pose', id }, at: ['id'] };
  return lookUpById(reference, found);
};

/** The same with time to compare hashes. */
export const lookUpInLibrary = async (reference: Reference, sheet: Pick<SheetSpecInput, 'poses'>, library: PoseLibrary): Promise<Look> =>
  (reference.hash === undefined ? lookUpAtOnce(reference, sheet, library) : lookUpIn(reference, sheet, library));
