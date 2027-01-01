/** What a Save does to one sheet, as a whole: an asana comes in, takes the place of others, or goes. */
import {
  isPin, isVariation, removeSteps, replaceStep, serializePose, stepAt, usedPoseIds, type SheetSpecInput, type StepPlace,
} from '@franzenzenhofer/asanakit-engine';
import { alone } from './newer.js';
import { addAsana, type PickableAsana } from './sheet-edits.js';
import { showAsana } from './step-asana.js';
import { readWork, writeWork, type Source } from './work.js';

export interface SaveEdit {
  /** Steps that show the asana from now on, with all that was said about them. */
  readonly replaces: readonly StepPlace[];
  /** Steps that go. */
  readonly removes: readonly StepPlace[];
  /** Whether it comes to the end of the last section. */
  readonly adds: boolean;
}

/** A step can ask for a side only of an asana that has a left and a right. */
const withoutSide = (sheet: SheetSpecInput, places: readonly StepPlace[]): SheetSpecInput =>
  places.reduce((next, place) => replaceStep(next, place, { ...stepAt(next, place), side: undefined }), sheet);

const replaced = (sheet: SheetSpecInput, places: readonly StepPlace[], { entry, pose }: PickableAsana): SheetSpecInput => {
  if (places.length === 0) return sheet;
  const shown = showAsana(sheet, places, entry);
  return pose.shows === undefined ? withoutSide(shown, places) : shown;
};

/** An asana that no step shows leaves the list. One of these may be an old version of what comes in, which would get another id beside it. */
const withoutUnused = (sheet: SheetSpecInput, ids: ReadonlySet<string>): SheetSpecInput => {
  const used = new Set(usedPoseIds(sheet));
  return { ...sheet, poses: (sheet.poses ?? []).filter(({ id }) => !ids.has(id) || used.has(id)) };
};

/** The asanas that the sheet carries whole. A variation in it may be made from one that goes, or that becomes another version. */
const wholeTexts = ({ poses = [] }: SheetSpecInput): readonly string[] =>
  poses.flatMap((entry) => (isPin(entry) || isVariation(entry) ? [] : [serializePose(alone(entry))]));

/**
 * The asana keeps its id: whoever lets another version of it stay in the sheet gives it an id of its own before. The bases are all
 * that may be needed, and the store keeps those that are.
 */
export const savedInto = async (source: Source, asana: PickableAsana, { replaces, removes, adds }: SaveEdit): Promise<Source> => {
  const { document, bases = [] } = await readWork('sheet', source);
  const leaving = new Set([asana.pose.id, ...[...replaces, ...removes].map((place) => stepAt(document, place).pose)]);
  // The places are those of the sheet as it was, so the steps go last.
  const changed = withoutUnused(removeSteps(replaced(document, replaces, asana), removes), leaving);
  const all = [...bases, ...wholeTexts(document), ...(asana.base === undefined ? [] : [asana.base])];
  const next = adds ? await addAsana(changed, { section: Math.max(0, (changed.sections ?? []).length - 1), asana, bases: all }) : changed;
  return { text: writeWork(next), bases: all };
};
