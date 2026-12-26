import { contentHash, isPin, isVariation, originOf, usedPoseIds, type Origin, type PoseSpec, type SheetSpecInput } from '../format/index.js';
import { carriedBase, knownEntries, type KnownEntry } from './known-entry.js';
import { inserted, itemAt, sectionAt, sectionsOf, stepsIn, type SheetSection } from './ops.js';
import { placeEntry } from './place-entry.js';

/** One section of the source. All numbers are indexes, counted from 0. */
export interface ChosenSection {
  readonly section: number;
  /** Only these steps of it, in this order. Without it, all of them. */
  readonly steps?: readonly number[];
}

export interface InsertPosition {
  /** The index that the first of the sections has afterwards. */
  readonly at: number;
  /**
   * Whole poses that the two sheets name by a hash and do not carry: the base of every variation, and a pinned pose whose id
   * means another pose in the target. They are found by id and hash, so more may be in here, also several versions of one.
   */
  readonly atHand?: readonly PoseSpec[];
}

const chosenSections = (source: SheetSpecInput, choice: 'all' | readonly ChosenSection[]): readonly SheetSection[] =>
  (choice === 'all' ? sectionsOf(source) : choice.map(({ section: index, steps }) => {
    const section = sectionAt(source, index);
    return steps === undefined ? section : { ...section, steps: steps.map((step) => itemAt(section.steps, step, stepsIn(index))) };
  }));

/** The variation of a base that has another id in the target. It means the same pose as before. */
const withBaseUnder = async (known: KnownEntry, id: string): Promise<KnownEntry> => {
  const { entry, base } = known;
  if (base === undefined || id === base.id || isPin(entry) || !isVariation(entry)) return known;
  const moved = { ...base, id };
  return { ...known, entry: { ...entry, extends: { ...entry.extends, id, hash: await contentHash(moved) } }, base: moved };
};

interface Brought {
  readonly sheet: SheetSpecInput;
  /** The id in the target for each id of the source. */
  readonly ids: ReadonlyMap<string, string>;
}

/** Brings the poses of the source into the target, each base before its variations, and one after the other: each may take an id. */
const bringPoses = async (
  target: SheetSpecInput, source: SheetSpecInput, known: readonly KnownEntry[], atHand: readonly PoseSpec[],
): Promise<Brought> => {
  const baseOf = new Map(await Promise.all(known.map(async ({ entry }) => [entry.id, await carriedBase(source, entry)] as const)));
  const bases = await knownEntries(source, new Set([...baseOf.values()].filter((id) => id !== undefined)), atHand);
  const ids = new Map<string, string>();
  let sheet = target;
  for (const each of [...bases, ...known]) {
    const base = ids.get(baseOf.get(each.entry.id) ?? '');
    const placed = await placeEntry(sheet, base === undefined ? each : await withBaseUnder(each, base), atHand);
    sheet = placed.sheet;
    ids.set(each.entry.id, placed.id);
  }
  return { sheet, ids };
};

/** Its own trail tells where a section was before it came into the source. Without one it is as old as the source. */
const trailOf = (section: SheetSection, source: SheetSpecInput, parent: Origin): Origin[] => {
  const { derivedFrom: own = [] } = section;
  return [parent, ...(own.length > 0 ? own : source.derivedFrom ?? [])];
};

/**
 * Copies sections of another sheet into this one, whole or some of their steps; with `all` the two are merged. The poses
 * come along as they are written: a pin stays a pin. One whose id means another content in the target gets a free id, and
 * its steps follow. Each section says which sheet it was taken from. Everything else, `startSide` too, is up to the target.
 */
export const insertSections = async (
  target: SheetSpecInput, source: SheetSpecInput, choice: 'all' | readonly ChosenSection[], { at, atHand = [] }: InsertPosition,
): Promise<SheetSpecInput> => {
  const chosen = chosenSections(source, choice);
  const known = await knownEntries(source, new Set(usedPoseIds(source)), atHand);
  const parent = originOf(source, await contentHash({ ...source, poses: known.map(({ entry: { id }, hash }) => ({ id, hash })) }));
  const used = new Set(usedPoseIds({ sections: [...chosen] }));
  const { sheet, ids } = await bringPoses(target, source, known.filter(({ entry }) => used.has(entry.id)), atHand);
  const sections = chosen.map((section): SheetSection => ({
    ...section,
    steps: section.steps.map((step) => ({ ...step, pose: ids.get(step.pose) ?? step.pose })),
    derivedFrom: trailOf(section, source, parent),
  }));
  return { ...sheet, sections: inserted(sectionsOf(target), at, sections, 'section') };
};
