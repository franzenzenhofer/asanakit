import {
  isVariation, RECOMMENDED_FAMILIES, serializePose, serializeSheet, type AnyPose, type PoseLibrary, type PoseSpec, type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { poses, sheets, variations, type HashedPose } from './read-library.js';
import type { Source } from './work.js';

export type { HashedPose };

export interface BundledLibrary extends PoseLibrary {
  readonly poses: ReadonlyMap<string, PoseSpec>;
  readonly posesAsWritten: ReadonlyMap<string, AnyPose>;
  /** Every asana in them is pinned by its hash. A file only names it, which means something among the files of the library alone. */
  readonly sheets: ReadonlyMap<string, SheetSpecInput>;
}

const byId = <Item extends { readonly id: string }>(items: readonly Item[]): ReadonlyMap<string, Item> => new Map(items.map((item) => [item.id, item]));

const wholePoses = poses.map(({ pose }) => pose);

const library: BundledLibrary = {
  poses: byId(wholePoses),
  posesAsWritten: byId<AnyPose>([...wholePoses, ...variations]),
  sheets: byId(sheets),
};

export const bundledLibrary = (): BundledLibrary => library;

const hashed = new Map(poses.map((asana) => [asana.pose.id, asana]));

export const libraryPose = (id: string): HashedPose | undefined => hashed.get(id);

const used = new Set(wholePoses.map(({ family }) => family).filter((family) => family !== undefined));

/** The families that the library has, in the order of the format. */
export const LIBRARY_FAMILIES: readonly string[] = [...new Set([...RECOMMENDED_FAMILIES, ...used])].filter((family) => used.has(family));

const familyRank = (family: string | undefined): number => LIBRARY_FAMILIES.findIndex((name) => name === family);

/** By family as the filter lists them, the easy ones first, so a list begins where a beginner does and not with arm balances. */
const inOrder = poses.toSorted(({ pose: one }, { pose: other }) =>
  familyRank(one.family) - familyRank(other.family) || Number(one.difficulty) - Number(other.difficulty));

/** The bundled asanas, each with its hash, in the order in which every list shows them. */
export const libraryPoses = (): readonly HashedPose[] => inOrder;

/** A bundled asana as it can be copied: its text, and for a variation the text of its base. */
export const libraryAsana = (id: string, { posesAsWritten }: Pick<BundledLibrary, 'posesAsWritten'> = library): Source | undefined => {
  const written = posesAsWritten.get(id);
  if (written === undefined) return undefined;
  if (!isVariation(written)) return { text: serializePose(written) };
  return { text: serializePose(written), base: serializePose(posesAsWritten.get(written.extends.id) as AnyPose) };
};

/** A bundled sheet as it can be opened in a session. */
export const librarySheet = (id: string): Source | undefined => {
  const sheet = library.sheets.get(id);
  return sheet === undefined ? undefined : { text: serializeSheet(sheet) };
};
