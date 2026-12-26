import {
  contentHash, fork, forkVariation, isPin, isVariation, type ContentHash, type PoseEntryInput, type PoseSpec, type SheetSpecInput,
} from '../format/index.js';
import { asDocument, knownEntries, newEntry, wholeOf, type KnownEntry } from './known-entry.js';
import { uniqueId } from './unique-id.js';

export interface PlacedEntry {
  readonly sheet: SheetSpecInput;
  /** Under which id a step of this sheet names the pose. */
  readonly id: string;
}

/** The id is content, so under another one the same pose has another hash. */
const hashUnder = async (known: KnownEntry, id: string): Promise<ContentHash> =>
  (id === known.entry.id ? known.hash : contentHash({ ...wholeOf(known), id }));

/** Another id makes it another pose: a copy that says what it was made from. A pin cannot get one, because nobody has a pose under it. */
const entryUnder = async (known: KnownEntry, id: string): Promise<PoseEntryInput> => {
  const { entry, base } = known;
  if (id === entry.id) return entry;
  if (base !== undefined && !isPin(entry) && isVariation(entry)) return forkVariation(asDocument(entry), id, base);
  return fork(wholeOf(known), id);
};

/**
 * Brings an entry into the list of the sheet, as it is written. A pose with the same content that is there already is taken
 * in its place. Where its id means another pose, it comes in under a free one, as with `placePose`.
 */
export const placeEntry = async (sheet: SheetSpecInput, known: KnownEntry, atHand: readonly PoseSpec[]): Promise<PlacedEntry> => {
  const { poses = [] } = sheet;
  const present = new Set(poses.map(({ id }) => id));
  const others = new Set<string>();
  let id = known.entry.id;
  while (present.has(id)) {
    const [there] = await knownEntries(sheet, new Set([id]), atHand);
    if (there?.hash === await hashUnder(known, id)) return { sheet, id };
    others.add(id);
    id = uniqueId(known.entry.id, others);
  }
  return { sheet: { ...sheet, poses: [...poses, await entryUnder(known, id)] }, id };
};

/**
 * `placePose` for a pose as a sheet stores it: a pin, a variation or a whole one. It goes into the list as it is given, and
 * a step names it by the id in the answer. `atHand` has to hold the base of the variation, or the pose that the pin names.
 */
export const placePoseEntry = async (sheet: SheetSpecInput, pose: PoseEntryInput, atHand: readonly PoseSpec[] = []): Promise<PlacedEntry> => {
  const known = await newEntry(pose, sheet, atHand);
  // A step that nobody can draw is refused here, while the caller still knows what was picked.
  wholeOf(known);
  return placeEntry(sheet, known, atHand);
};
