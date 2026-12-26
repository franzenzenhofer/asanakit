import { byHash, findExact, hashWith, posesFor, referencesOf, type OwnDocument, type PosesByHash } from './bundle-hash.js';
import type { BackupSpec, CollectionSpec } from './collection.js';
import type { DocumentKind } from './document-kinds.js';
import { problemOf } from './errors.js';
import type { ContentHash } from './hash.js';
import type { AnyDocument } from './parse.js';
import type { Path, Problem } from './problem.js';
import type { Locate } from './read-text.js';
import type { PoseSpec } from './schema.js';
import { usedPoseIds } from './sheet.js';
import { isVariation } from './variation.js';

/*
 * What the documents of one file are to each other. The list of the header says what belongs to somebody. A pose that is
 * not on it only came along, and some document has to name it by its hash. So the same id can be there twice: a pose as it
 * is now, and as it was when a variation was made from it.
 */

/** A document that can be read. `number` counts from 1. */
export interface Entry<Document extends AnyDocument = AnyDocument> {
  readonly number: number;
  readonly document: Document;
  readonly locate: Locate;
}

/** One that cannot, with what it says it is, if that much is left of it. */
export interface Damaged {
  /** Every hash by which it names a pose. A comment or another text with a hash in it names none. */
  readonly names: ReadonlySet<unknown>;
  readonly kind: unknown;
  readonly id: unknown;
  readonly problems: readonly Problem[];
}

/** A document that lists the others. */
export type Header = Entry<CollectionSpec | BackupSpec>;

/** What the file holds, sorted. */
export interface Contents {
  readonly documents: readonly OwnDocument[];
  readonly carried: PosesByHash;
  readonly problems: readonly Problem[];
}

type OwnEntry = Entry<OwnDocument>;

const isSame = (a: { readonly kind: unknown; readonly id: unknown }, b: { readonly kind: unknown; readonly id: unknown }): boolean =>
  a.kind === b.kind && a.id === b.id;

const WITHOUT_LIST: readonly DocumentKind[] = ['pose', 'sheet'];
const IN_BACKUP: readonly DocumentKind[] = ['pose', 'sheet', 'collection'];

interface Sorted {
  readonly entries: readonly OwnEntry[];
  readonly problems: readonly Problem[];
}

/** Takes out what may stand only at the start of a file. */
const inPlace = (entries: readonly Entry[], allowed: readonly DocumentKind[]): Sorted => ({
  entries: entries.filter((entry): entry is OwnEntry => allowed.includes(entry.document.kind)),
  problems: entries.filter(({ document }) => !allowed.includes(document.kind))
    .map(({ document: { kind }, locate }) => problemOf({ code: 'header-not-first', kind }, locate(['kind']))),
});

const twice = ({ document: { kind, id }, locate }: OwnEntry, first: OwnEntry): Problem =>
  problemOf({ code: 'document-twice', kind, id, first: first.number }, locate(['id']));

/** A file whose first document lists nothing: every document belongs to somebody. */
export const withoutList = (all: readonly Entry[]): Contents => {
  const { entries, problems } = inPlace(all, WITHOUT_LIST);
  const firstLike = ({ document }: OwnEntry): OwnEntry | undefined => entries.find((entry) => isSame(entry.document, document));
  const again = entries.flatMap((entry) => {
    const first = firstLike(entry);
    return first === undefined || first === entry ? [] : [twice(entry, first)];
  });
  return {
    documents: entries.filter((entry) => firstLike(entry) === entry).map(({ document }) => document),
    carried: new Map(),
    problems: [...problems, ...again],
  };
};

/** The list is damaged. Nobody knows what only came along, so everything is given out and nothing is compared. */
export const withLostList = (all: readonly Entry[]): Contents => {
  const { entries, problems } = inPlace(all, IN_BACKUP);
  return { documents: entries.map(({ document }) => document), carried: new Map(), problems };
};

/** The documents of a file with what is known about them. */
interface File {
  readonly header: Header;
  readonly entries: readonly OwnEntry[];
  readonly damaged: readonly Damaged[];
  readonly inFile: PosesByHash;
  readonly hashes: ReadonlyMap<OwnEntry, ContentHash | undefined>;
  /** Every hash by which a document of the file names a pose. */
  readonly wanted: ReadonlySet<ContentHash | undefined>;
}

const wholePose = ({ document }: OwnEntry): PoseSpec | undefined =>
  (document.kind === 'pose' && !isVariation(document) ? document : undefined);

const readFile = async (header: Header, entries: readonly OwnEntry[], damaged: readonly Damaged[]): Promise<File> => {
  const inFile = await byHash(entries.flatMap((entry) => wholePose(entry) ?? []));
  const hashes = new Map(await Promise.all(entries.map(async (entry) =>
    [entry, await hashWith(entry.document, await posesFor(entry.document, inFile))] as const)));
  const wanted = new Set(entries.flatMap(({ document }) => referencesOf(document).map(({ hash }) => hash)));
  return { header, entries, damaged, inFile, hashes, wanted };
};

/** Whether another document names this pose by its hash, so that it may be here for that alone. In a damaged one the hash can still be read. */
const isWanted = (entry: OwnEntry, { hashes, wanted, damaged }: File): boolean => {
  const hash = hashes.get(entry);
  return wholePose(entry) !== undefined && hash !== undefined && (wanted.has(hash) || damaged.some(({ names }) => names.has(hash)));
};

type Item = Header['document']['items'][number];

/** The document that an item of the list means, and what is wrong with it. */
interface Match {
  readonly entry?: OwnEntry | undefined;
  readonly problems?: readonly Problem[];
}

const notThere = ({ kind, id, hash }: Item, path: Path, { header, damaged }: File): Match => {
  // It is there, and what is wrong with it is told at its own place.
  if (damaged.some((other) => isSame(other, { kind, id }))) return {};
  // Like a pin in a sheet: whoever reads the collection looks for exactly this one elsewhere, such as in the library.
  if (header.document.kind === 'collection' && hash !== undefined) return {};
  return { problems: [problemOf({ code: 'document-missing', kind, id }, header.locate(path))] };
};

/**
 * Why nobody can ever compare the hash of this document: it names a pose and not which version of it. One that names a version
 * which is not in the file is right, and whoever has that one compares. In a backup `lostBases` tells of the bases.
 */
const notPinned = ({ document, locate }: OwnEntry, { header }: File): Problem[] => {
  const used = document.kind === 'sheet' ? new Set(usedPoseIds(document)) : undefined;
  return referencesOf(document).flatMap(({ as, id, hash, path, entry }) => {
    if (hash !== undefined || used?.has(entry) === false) return [];
    if (as === 'pin') return [problemOf({ code: 'pose-not-pinned', pose: id }, locate(path))];
    return header.document.kind === 'backup' ? [] : [problemOf({ code: 'base-not-pinned', base: id }, locate(path))];
  });
};

const matchByHash = (item: Item, hash: ContentHash, path: Path, file: File): Match => {
  const { kind, id } = item;
  const candidates = file.entries.filter(({ document }) => isSame(document, item));
  const exact = candidates.find((entry) => file.hashes.get(entry) === hash);
  const entry = exact ?? candidates.find((candidate) => !isWanted(candidate, file));
  if (entry === undefined) return notThere(item, path, file);
  const found = file.hashes.get(entry);
  if (found === undefined) return { entry, problems: notPinned(entry, file) };
  if (found === hash) return { entry };
  return { entry, problems: [problemOf({ code: 'document-changed', kind, id, hash, found }, file.header.locate([...path, 'hash']))] };
};

const matchById = (item: Item, path: Path, file: File): Match => {
  const { kind, id } = item;
  const candidates = file.entries.filter(({ document }) => isSame(document, item));
  if (candidates.length === 0) return notThere(item, path, file);
  if (candidates.length + file.damaged.filter((other) => isSame(other, item)).length === 1) return { entry: candidates[0] };
  return {
    entry: candidates.find((candidate) => !isWanted(candidate, file)),
    problems: [problemOf({ code: 'which-version', kind, id }, file.header.locate(path))],
  };
};

const matchItems = (file: File): readonly Match[] => file.header.document.items.map((item: Item, index) => {
  const path = ['items', index];
  return item.hash === undefined ? matchById(item, path, file) : matchByHash(item, item.hash, path, file);
});

/** A backup has to bring back every variation, also when its base was changed or deleted long ago. */
const lostBases = async ({ document, locate }: OwnEntry, inFile: PosesByHash): Promise<readonly Problem[]> => {
  const poses = await posesFor(document, inFile);
  return referencesOf(document).filter((reference) => reference.as === 'base' && findExact(reference, poses) === undefined)
    .map(({ id, hash, path }) => problemOf({ code: 'base-not-in-file', base: id, ...(hash === undefined ? {} : { hash }) }, locate(path)));
};

/** What the list does not name and nobody asked for is somebody's work all the same, unless that one is there already. */
const sortRest = (rest: readonly OwnEntry[], listed: readonly OwnEntry[]): Sorted => {
  const entries = [...listed];
  const problems = rest.map((entry) => {
    const { document: { kind, id }, locate } = entry;
    const first = entries.find(({ document }) => isSame(document, entry.document));
    if (first !== undefined) return twice(entry, first);
    entries.push(entry);
    return problemOf({ code: 'document-not-listed', kind, id }, locate(['id']));
  });
  return { entries, problems };
};

/** Tells what belongs to somebody from what only came along, and whether the file holds what its list says. */
export const compareWithList = async (header: Header, all: readonly Entry[], damaged: readonly Damaged[]): Promise<Contents> => {
  const { entries, problems } = inPlace(all, header.document.kind === 'backup' ? IN_BACKUP : WITHOUT_LIST);
  const file = await readFile(header, entries, damaged);
  const matches = matchItems(file);
  const listed = matches.flatMap(({ entry }) => entry ?? []);
  const others = entries.filter((entry) => !listed.includes(entry));
  const rest = sortRest(others.filter((entry) => !isWanted(entry, file)), listed);
  const own = entries.filter((entry) => rest.entries.includes(entry));
  const bases = header.document.kind === 'backup' ? await Promise.all(own.map((entry) => lostBases(entry, file.inFile))) : [];
  return {
    documents: own.map(({ document }) => document),
    carried: await byHash(others.filter((entry) => isWanted(entry, file)).flatMap((entry) => wholePose(entry) ?? [])),
    problems: [...problems, ...matches.flatMap((match) => match.problems ?? []), ...rest.problems, ...bases.flat()],
  };
};
