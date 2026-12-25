import { parsePose, sheetSchema, type PoseSpecInput } from '@asanakit/format/index.js';
import { parse as parseYamlRaw } from 'yaml';
import { bundleSheet, canonical } from '../state/bundle.js';
import { uniqueId, type SavedPose, type SavedSheet } from '../state/collection.js';
import { toYaml } from '../state/serialize.js';

interface Entry {
  readonly id: string;
  readonly name: string;
}

/** What merging must know about a kind of document. */
export interface Kind<T extends Entry> {
  /** Equal for two entries that hold the same document, whatever their ids and list names are. */
  readonly content: (entry: T) => string;
  readonly withId: (entry: T, id: string) => T;
}

export const poseKind: Kind<SavedPose> = {
  content: (entry) => canonical({ ...parsePose(entry.yaml, entry.id), id: '' }),
  withId: (entry, id) => ({ ...entry, id, yaml: toYaml({ ...(parseYamlRaw(entry.yaml) as PoseSpecInput), id }) }),
};

/**
 * Two sheets are equal when they print the same poses, so a sheet that names an
 * own pose equals one that carries the copy.
 */
export const sheetKind = (ownPoses: readonly SavedPose[]): Kind<SavedSheet> => ({
  content: ({ spec }): string => {
    const bundled = sheetSchema.parse(bundleSheet(spec, ownPoses));
    const poses = [...bundled.poses].sort((a, b) => (a.id < b.id ? -1 : Number(a.id > b.id)));
    return canonical({ ...bundled, poses, id: '' });
  },
  withId: (entry, id) => ({ ...entry, id, spec: { ...entry.spec, id } }),
});

/** The list shows which of two versions came from the file; the document itself keeps its name. */
const FROM_BACKUP = ' (from backup)';

const fromBackup = <T extends Entry>(kind: Kind<T>, entry: T, id: string): T =>
  ({ ...kind.withId(entry, id), name: entry.name.endsWith(FROM_BACKUP) ? entry.name : `${entry.name}${FROM_BACKUP}` });

const findSame = <T extends Entry>(list: readonly T[], entry: T, kind: Kind<T>): T | undefined => {
  const content = kind.content(entry);
  return list.find((other) => kind.content(other) === content);
};

export interface Merged<T> {
  readonly list: readonly T[];
  /** The id each incoming entry has now. */
  readonly ids: ReadonlyMap<string, string>;
  /** How many entries came in under a new id, because theirs already means something else here. */
  readonly keptBoth: number;
}

/** Every entry of both lists survives; an incoming one that is already here is not added again. */
export const mergeEntries = <T extends Entry>(
  here: readonly T[], incoming: readonly T[], kind: Kind<T>, reserved: Iterable<string>,
): Merged<T> => {
  const list = [...here];
  const ids = new Map<string, string>();
  const taken = new Set([...reserved, ...[...here, ...incoming].map((entry) => entry.id)]);
  let keptBoth = 0;
  for (const entry of incoming) {
    const sameId = list.find((other) => other.id === entry.id);
    if (sameId === undefined) {
      list.push(entry);
      ids.set(entry.id, entry.id);
      continue;
    }
    // An earlier restore may have brought it in under another id.
    const twin = findSame([sameId, ...here], entry, kind);
    const id = twin?.id ?? uniqueId(entry.id, taken);
    ids.set(entry.id, id);
    if (twin !== undefined) continue;
    taken.add(id);
    list.push(fromBackup(kind, entry, id));
    keptBoth += 1;
  }
  return { list, ids, keptBoth };
};

/** An unsaved document of the backup becomes an entry of its own, unless one with the same content exists. */
export const addUnsaved = <T extends Entry>(
  list: readonly T[], entry: T, kind: Kind<T>, reserved: Iterable<string>,
): readonly T[] => {
  if (findSame(list, entry, kind) !== undefined) return list;
  const id = uniqueId(entry.id, new Set([...reserved, ...list.map((other) => other.id)]));
  return [...list, fromBackup(kind, entry, id)];
};
