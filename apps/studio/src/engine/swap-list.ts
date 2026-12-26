/** What to offer in the place of an asana, before anybody searches. */
import { isPin, isVariation, type PoseEntryInput, type PoseSpec, type SheetSpecInput, type StepPlace } from '@franzenzenhofer/asanakit-engine';
import type { ListedAsana, Shelves } from './pick-list.js';
import type { PickableAsana } from './sheet-edits.js';
import { stepAt } from './step-edits.js';
import { BUNDLED, kinOf, type Kin } from './variations.js';

export interface SwapSuggestions {
  /** The asana that it is a variation of comes first. */
  readonly variations: readonly PickableAsana[];
  /** The others of its family. */
  readonly family: readonly PickableAsana[];
}

export interface Swapped {
  readonly sheet: SheetSpecInput;
  readonly place: StepPlace;
  /** The asana that the step shows now. Undefined when this device has no drawing of it. */
  readonly pose: PoseSpec | undefined;
}

interface Offer extends Kin {
  readonly asana: PickableAsana;
}

const bundledBases = new Map(BUNDLED.map(({ id, baseId }) => [id, baseId]));

/** A sheet only pins an asana of the library, so there the library says what it is a variation of. */
const baseOf = (entry: PoseEntryInput): string | undefined => {
  if (isPin(entry)) return bundledBases.get(entry.id);
  return isVariation(entry) ? entry.extends.id : undefined;
};

const offerOf = ({ asana }: ListedAsana): Offer => ({ id: asana.pose.id, baseId: baseOf(asana.entry), asana });

export const suggestSwaps = ({ sheet, place, pose }: Swapped, { own, library }: Shelves<ListedAsana, ListedAsana>): SwapSuggestions => {
  const id = stepAt(sheet, place).pose;
  const entry = (sheet.poses ?? []).find((other) => other.id === id);
  const all = [...own, ...library].map(offerOf);
  const variations = kinOf({ id, baseId: entry && baseOf(entry) }, all);
  const family = (pose ?? all.find((other) => other.id === id)?.asana.pose)?.family;
  const others = all.filter((other) => family !== undefined && other.asana.pose.family === family && other.id !== id && !variations.includes(other));
  return { variations: variations.map(({ asana }) => asana), family: others.map(({ asana }) => asana) };
};
