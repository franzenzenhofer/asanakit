import {
  contentHash, isPin, originOf, usedPoseIds, type PoseEntryInput, type PosePin, type PoseSpec, type SheetSpecInput,
} from '../format/index.js';
import { asDocument } from './known-entry.js';
import { findEntries, lookUpIn, referenceOf, type FoundEntry, type PoseLibrary } from './resolve-sheet.js';

/*
 * One sheet can travel in two ways with the same content hash. For a link it only names what the reader can find by its hash;
 * for a file it carries every pose whole. An entry that no step names has no meaning, so neither packing has it.
 */

export type Packing = 'pins' | 'full';

/** A variation as a pose that stands alone. Its base goes to the end of the trail, because `extends` no longer says it. */
const writtenOut = async ({ whole, base }: FoundEntry): Promise<PoseEntryInput> =>
  (base === undefined ? whole : { ...whole, derivedFrom: [...(whole.derivedFrom ?? []), originOf(base, await contentHash(base))] });

/** `list` is what the reader gets: the base of a variation can be there, or in the library. */
const forLink = async (found: FoundEntry, list: readonly PoseEntryInput[], library: PoseLibrary): Promise<PoseEntryInput> => {
  const { entry, whole } = found;
  const pin: PosePin = { id: entry.id, hash: await contentHash(asDocument(whole)) };
  if ('pose' in await lookUpIn({ as: 'pose', ...pin, path: [] }, {}, library)) return pin;
  const reference = referenceOf(entry, []);
  const isComplete = reference === undefined || 'pose' in await lookUpIn(reference, { poses: [...list] }, library);
  return isComplete ? entry : writtenOut(found);
};

/** What a pin with a hash means is up to the reader: nobody has to have the pose to pass the pin on. */
const isExactPin = (entry: PoseEntryInput): boolean => isPin(entry) && entry.hash !== undefined;

/**
 * The same sheet, packed for a link (`pins`) or for a file (`full`). With `pins`, a pose that the library has, as it is now or
 * among its `versions`, is named by its hash; any other is carried, and a variation stays one as long as the reader finds its
 * base. With `full`, nothing outside the sheet is needed to draw it.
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
  const found = await findEntries(sheet, { ...library, versions: [...(library.versions ?? []), ...own] }, isLookedUp);
  const byId = new Map(found.map((each) => [each.entry.id, each]));
  const poses = await Promise.all(list.map(async (entry) => {
    const known = byId.get(entry.id);
    if (known === undefined) return entry;
    return packing === 'full' ? writtenOut(known) : forLink(known, list, library);
  }));
  return { ...sheet, poses };
};
