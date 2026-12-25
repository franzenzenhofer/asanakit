import { usedPoseIds, type PoseEntryInput, type PoseSpec, type SheetSpecInput } from '../format/index.js';
import { carriedBase, newEntry, wholeOf } from './known-entry.js';
import { replaceStep, sectionsOf, stepAt, type SheetStep, type StepPlace } from './ops.js';
import { placeEntry } from './place-entry.js';

/** Every pose that a step other than these names. */
const usedElsewhere = (sheet: SheetSpecInput, places: readonly StepPlace[]): ReadonlySet<string> =>
  new Set(usedPoseIds({
    sections: sectionsOf(sheet).map((section, index) => ({
      ...section, steps: section.steps.filter((_, step) => !places.some((place) => place.section === index && place.step === step)),
    })),
  }));

/** Without the poses that lose their last step, and without their bases, unless the new pose or one that stays is a variation of them. */
const withoutSwapped = async (sheet: SheetSpecInput, places: readonly StepPlace[], incoming: PoseEntryInput): Promise<SheetSpecInput> => {
  const { poses = [] } = sheet;
  const baseOf = new Map(await Promise.all(poses.map(async (entry) => [entry.id, await carriedBase(sheet, entry)] as const)));
  const used = usedElsewhere(sheet, places);
  const swapped = places.map((place) => stepAt(sheet, place).pose);
  const leaving = new Set([...swapped, ...swapped.map((id) => baseOf.get(id))].filter((id) => id !== undefined && !used.has(id)));
  const needed = new Set(poses.filter(({ id }) => !leaving.has(id)).map(({ id }) => baseOf.get(id)));
  needed.add(await carriedBase(sheet, incoming));
  return { ...sheet, poses: poses.filter(({ id }) => !leaving.has(id) || needed.has(id)) };
};

/** The label was a name for the old pose. A step can ask for a side only of a pose that says which one it shows. */
const stepWith = (step: SheetStep, pose: string, { shows }: Pick<PoseSpec, 'shows'>): SheetStep => {
  const dropped = shows === undefined ? ['label', 'side'] : ['label'];
  return { ...Object.fromEntries(Object.entries(step).filter(([key]) => !dropped.includes(key))), pose };
};

/**
 * Shows another pose at these steps. Everything the teacher said about them stays, but for the label, and for the side when
 * the new pose has none. The old pose leaves the list with its last step. The new one comes in as it is given: whole, as a
 * variation or as a pin. `atHand` has to hold the base of the variation, or the pose that the pin names.
 */
export const swapPose = async (
  sheet: SheetSpecInput, steps: readonly StepPlace[], pose: PoseEntryInput, atHand: readonly PoseSpec[] = [],
): Promise<SheetSpecInput> => {
  if (steps.length === 0) return sheet;
  const known = await newEntry(pose, sheet, atHand);
  const { shows } = wholeOf(known);
  const placed = await placeEntry(await withoutSwapped(sheet, steps, pose), known, atHand);
  return steps.reduce((next, place) => replaceStep(next, place, stepWith(stepAt(sheet, place), placed.id, { shows })), placed.sheet);
};
