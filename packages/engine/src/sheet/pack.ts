import {
  contentHash, extensionsOf, isExtension, isPin, isVariation, originOf, usedPoseIds,
  type PoseEntryInput, type PosePin, type PoseSpec, type SheetSpecInput,
} from '../format/index.js';
import { asDocument } from './known-entry.js';
import { lookUpIn, referenceOf, type PoseLibrary } from './look-up.js';
import { findEntries, type FoundEntry } from './resolve-sheet.js';

/*
 * One sheet can travel in two ways with the same content hash. For a link it only names what the reader can find by its hash;
 * for a file it carries every pose whole. An entry that no step names has no meaning, so neither packing has it.
 */

export type Packing = 'pins' | 'full';

/** A variation as a pose that stands alone. Its base goes to the end of the trail, because `extends` no longer says it. */
const writtenOut = async ({ entry, whole, base }: FoundEntry): Promise<PoseEntryInput> => {
  if (base === undefined || isPin(entry) || !isVariation(entry)) return whole;
  const origin = { ...originOf(base, await contentHash(base)), ...extensionsOf(entry.extends) };
  return { ...whole, derivedFrom: [...(whole.derivedFrom ?? []), origin] };
};

/** Every key of another program below the first level, with the way to it. */
const innerExtensions = (value: unknown, path: readonly string[] = []): string[] => {
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) => {
    if (!isExtension(key)) return innerExtensions(inner, [...path, key]);
    return path.length === 0 ? [] : [JSON.stringify([...path, key, inner])];
  });
};

/** The pin that says the same as this entry, if the reader finds the pose, and if nothing of another program would be lost. */
const pinOf = async ({ entry, whole }: FoundEntry, library: PoseLibrary): Promise<PosePin | undefined> => {
  const pin: PosePin = { id: entry.id, hash: await contentHash(asDocument(whole)) };
  const look = await lookUpIn({ as: 'pose', ...pin, path: [] }, {}, library);
  if (!('pose' in look)) return undefined;
  const there = new Set(innerExtensions(look.pose));
  // A pin has room for the keys of the pose itself, and for none that stand further in.
  return innerExtensions(entry).every((key) => there.has(key)) ? { ...pin, ...extensionsOf(entry) } : undefined;
};

/** `list` is what the reader gets: the base of a variation is in there, or in the library. */
const readable = async (found: FoundEntry, list: readonly PoseEntryInput[], library: PoseLibrary): Promise<PoseEntryInput> => {
  const reference = referenceOf(found.entry, []);
  const isComplete = reference === undefined || 'pose' in await lookUpIn(reference, { poses: [...list] }, library);
  return isComplete ? found.entry : writtenOut(found);
};

/** First everything that can be a pin becomes one, because a pin is no base: only then is it known which variation still has its own. */
const forLink = async (list: readonly PoseEntryInput[], found: ReadonlyMap<string, FoundEntry>, library: PoseLibrary): Promise<PoseEntryInput[]> => {
  const pins = new Map(await Promise.all([...found].map(async ([id, each]) => [id, await pinOf(each, library)] as const)));
  const named = list.map((entry) => pins.get(entry.id) ?? entry);
  return Promise.all(named.map(async (entry) => {
    const known = found.get(entry.id);
    return known === undefined || isPin(entry) ? entry : readable(known, named, library);
  }));
};

/** What a pin with a hash means is up to the reader: nobody has to have the pose to pass the pin on. */
const isExactPin = (entry: PoseEntryInput): boolean => isPin(entry) && entry.hash !== undefined;

/**
 * The same sheet, packed for a link (`pins`) or for a file (`full`). With `pins`, a pose that the library has, as it is now or
 * among its `versions`, is named by its hash; any other is carried, and a variation stays one as long as the reader finds its
 * base. With `full`, nothing outside the sheet is needed to draw it. Keys of other programs come along in both.
 *
 * `own` are poses that the sheet names and only the caller has, such as the base of a variation of an own asana. A reader has
 * not got them, so they never become a pin. A pose that is needed and missing is an error that names it.
 */
export const packSheet = async <Sheet extends SheetSpecInput>(
  sheet: Sheet, packing: Packing, library: PoseLibrary, own: readonly PoseSpec[] = [],
): Promise<Sheet> => {
  const used = new Set(usedPoseIds(sheet));
  const list = (sheet.poses ?? []).filter(({ id }) => used.has(id));
  const isLookedUp = (entry: PoseEntryInput): boolean => used.has(entry.id) && (packing === 'full' || !isExactPin(entry));
  const entries = await findEntries(sheet, { ...library, versions: [...(library.versions ?? []), ...own] }, isLookedUp);
  const found = new Map(entries.map((each) => [each.entry.id, each]));
  const poses = packing === 'pins' ? await forLink(list, found, library) : await Promise.all(list.map(async (entry) => {
    const known = found.get(entry.id);
    return known === undefined ? entry : writtenOut(known);
  }));
  return { ...sheet, poses };
};
