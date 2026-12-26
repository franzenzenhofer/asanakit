import { differencesBetween } from '../../engine/differences.js';
import { checkedDocument, type DrawnKind } from '../../engine/documents.js';
import { bundledLibrary } from '../../engine/library.js';
import { listWork } from '../../engine/listed-work.js';
import { originalOf, picturedAsana, trailOf, type Ancestor, type FindVersion } from '../../engine/origin.js';
import { libraryHash } from '../../engine/received.js';
import { readWork, sourceOf, type Source } from '../../engine/work.js';
import { goneBack } from '../../remix/go-back.js';
import { answerFrom } from '../../store/follow.js';
import type { ObjectStore } from '../../store/objects.js';
import { objectStore } from '../../store/opened.js';
import { isSameState, type ObjectVersion, type StoredObject } from '../../store/record.js';
import { KEPT } from '../../store/versions.js';
import type { Pictured } from '../my-work/cover.js';
import { bundledObject, findObject, type FoundObject } from '../sheet/load-sheet.js';
import type { Made, Place } from './words.js';

export interface PlacedAncestor extends Ancestor {
  readonly place: Place;
}

export interface Compared {
  /** What the original is called. */
  readonly original: string;
  /** Only of an asana: a sheet has no single figure that could show what is different. */
  readonly pictures?: readonly [Pictured, Pictured];
  /** Of the present one, and only what "Go back to the original" takes back: the name stays, so it is not among them. */
  readonly differences: readonly string[];
  /** What the object is after that. */
  readonly back: Source;
}

/** What the object was once. */
export interface Earlier {
  readonly version: ObjectVersion;
  /** To be drawn. */
  readonly work: Pictured;
  /** Of that version, from the present one. */
  readonly differences: readonly string[];
}

export interface OpenOrigin {
  readonly kind: DrawnKind;
  readonly name: string;
  readonly made: Made;
  /** Only for something the teacher made. What was received, or belongs to the Library, stays as it is. */
  readonly own?: StoredObject;
  readonly trail: readonly PlacedAncestor[];
  /** As the store has it. Missing for what belongs to the Library. */
  readonly stored?: StoredObject;
  /** The last one first. */
  readonly versions: readonly Earlier[];
  /** Missing when it was made from nothing, or when nobody here has the version it was made from. */
  readonly compared?: Compared;
}

const inLibrary = (kind: DrawnKind, id: string): boolean => {
  const { posesAsWritten, sheets } = bundledLibrary();
  return kind === 'pose' ? posesAsWritten.has(id) : sheets.has(id);
};

/** The present state, then the earlier ones, then the Library. The hash decides, so another version is never taken for the original. */
const versionFinder = (store: ObjectStore, kind: DrawnKind): FindVersion => async ({ id, hash }) => {
  const present = await answerFrom(() => store.read(kind, id));
  const versions = [...('value' in present && present.value !== undefined ? [present.value] : []), ...await store.versions(kind, id)];
  return versions.find((version) => version.hash === hash) ?? (await libraryHash({ kind, id }) === hash ? bundledObject(kind, id) : undefined);
};

const compare = async (kind: DrawnKind, mine: Source, original: Source): Promise<Compared> => {
  const [work, first] = await Promise.all([readWork(kind, mine), readWork(kind, original)]);
  const back = sourceOf(await goneBack(work, first));
  return {
    original: first.document.name, back,
    differences: await differencesBetween(back, mine),
    ...(kind === 'pose' ? { pictures: [await picturedAsana(original), await picturedAsana(mine)] as const } : {}),
  };
};

/** After an Undo in an editor there is one that is what the present one is. */
const earlierOf = async (store: ObjectStore, now: StoredObject): Promise<readonly Earlier[]> => {
  const others = (await store.versions(now.kind, now.id)).filter((version) => !isSameState(version, now)).slice(0, KEPT);
  return Promise.all(others.map(async (version) => ({ version, work: listWork(version), differences: await differencesBetween(now, version) })));
};

const placeIn = async (store: ObjectStore, kind: DrawnKind): Promise<(id: string) => Place> => {
  const own = new Set((await store.refs()).filter((ref) => ref.kind === kind).map(({ id }) => id));
  return (id) => {
    if (own.has(id)) return 'my-work';
    return inLibrary(kind, id) ? 'library' : 'away';
  };
};

const madeBy = ({ origin, source }: FoundObject): Made => {
  if (origin === 'library') return { owner: origin };
  const { by } = checkedDocument(source.text);
  return { owner: origin, since: source.createdAt, ...(typeof by === 'string' ? { by } : {}) };
};

/** Reads one object with its whole trail, and compares it with its original. Undefined when this device has none. */
export const originLoader = (kind: DrawnKind, id: string) => async (): Promise<OpenOrigin | undefined> => {
  const found = await findObject(kind, id);
  if (found === undefined) return undefined;
  const store = await objectStore();
  const placeOf = await placeIn(store, kind);
  const original = await originalOf(found.source, versionFinder(store, kind));
  return {
    kind, name: checkedDocument(found.source.text).name, made: madeBy(found),
    ...(found.origin === 'made-here' ? { own: found.source } : {}),
    ...(found.origin === 'library' ? { versions: [] } : { stored: found.source, versions: await earlierOf(store, found.source) }),
    trail: trailOf(found.source).map((ancestor) => ({ ...ancestor, place: placeOf(ancestor.id) })),
    ...(original === undefined ? {} : { compared: await compare(kind, found.source, original) }),
  };
};
