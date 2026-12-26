/** The asana that a step of a sheet shows, for a change that is made to it in this sheet alone. */
import {
  completeSheet, isPin, isVariation, replaceStep, serializePose, stepAt,
  type PoseEntryInput, type PoseSpec, type SheetSpecInput, type StepPlace, type StyleId,
} from '@franzenzenhofer/asanakit-engine';
import { placesWith } from './drawable-sheet.js';
import { identify, textsIn } from './identity.js';
import { libraryAsana, libraryPose } from './library.js';
import { alone } from './newer.js';
import { siteVersions } from './versions.js';
import type { Source } from './work.js';

/** Every figure of a sheet has this one, also while its asana is being changed. */
export const sheetStyle = (sheet: SheetSpecInput): StyleId => {
  const { style } = completeSheet(sheet).print;
  return style;
};

export const entryAt = (sheet: SheetSpecInput, place: StepPlace): PoseEntryInput => {
  const { pose } = stepAt(sheet, place);
  const { poses = [] } = sheet;
  const entry = poses.find(({ id }) => id === pose);
  if (entry === undefined) throw new Error(`the sheet "${sheet.id}" has a step with "${pose}" and does not list it`);
  return entry;
};

/** `kept` are the ids of the asanas in My work. What neither they nor the Library have, nobody finds but in this sheet. */
export const isOnlyHere = (entry: PoseEntryInput, kept: ReadonlySet<string>): boolean =>
  !isPin(entry) && !kept.has(entry.id) && libraryPose(entry.id) === undefined;

/** The other steps with the asana of this one. */
export const alsoAt = (sheet: SheetSpecInput, place: StepPlace): readonly StepPlace[] => {
  const wanted = stepAt(sheet, place).pose;
  const { sections = [] } = sheet;
  return sections.flatMap(({ steps }, section) => steps.flatMap(({ pose }, step) =>
    (pose === wanted && !(section === place.section && step === place.step) ? [{ section, step }] : [])));
};

const usedIds = ({ sections = [] }: SheetSpecInput): ReadonlySet<string> => new Set(sections.flatMap(({ steps }) => steps.map(({ pose }) => pose)));

/**
 * Shows this asana at these steps, in the form in which it is given, and says nothing else about them: side, hold, note and label stay.
 * The asana that they showed before leaves the list with its last step, unless a variation in the sheet says only the difference from it.
 * It works at once, because it follows a finger.
 */
export const showAsana = (sheet: SheetSpecInput, places: readonly StepPlace[], entry: PoseEntryInput): SheetSpecInput => {
  const other = places.filter((place) => stepAt(sheet, place).pose !== entry.id);
  const left = new Set(other.map((place) => stepAt(sheet, place).pose));
  const shown = other.reduce((next, place) => replaceStep(next, place, { ...stepAt(next, place), pose: entry.id }), sheet);
  const { poses = [] } = sheet;
  const all = poses.some(({ id }) => id === entry.id) ? poses.map((one) => (one.id === entry.id ? entry : one)) : [...poses, entry];
  const used = usedIds(shown);
  const bases = new Set(all.flatMap((one) => (!isPin(one) && isVariation(one) ? [one.extends.id] : [])));
  return { ...shown, poses: all.filter((one) => !left.has(one.id) || used.has(one.id) || (!isPin(one) && bases.has(one.id))) };
};

export interface AtHand {
  /** The asana as the step shows it. Only the hash of a drawing of the Library is in the list. */
  readonly pose?: PoseSpec;
  /** The texts of the asanas that the variations of the sheet are made from. */
  readonly bases: readonly string[];
}

/** An asana of the list as a text of its own. Of the Library that is its file, or the older drawing that the sheet means. */
export const asanaSource = async (sheet: SheetSpecInput, entry: PoseEntryInput, { pose, bases }: AtHand): Promise<Source> => {
  if (isPin(entry)) {
    if (libraryPose(entry.id)?.hash === entry.hash) return libraryAsana(entry.id) as Source;
    if (pose === undefined) throw new Error(`nobody has the drawing of "${entry.id}" that the sheet "${sheet.id}" means`);
    return { text: serializePose(pose) };
  }
  const written = alone(entry);
  if (!isVariation(written)) return { text: serializePose(written) };
  const identity = await identify(written, [textsIn(sheet), ...placesWith(bases, siteVersions)]);
  if ('fault' in identity) throw new Error(`"${written.name}" cannot be opened: ${identity.fault.code}`);
  return { text: serializePose(written), base: identity.base as string };
};

/** An asana that the sheet carries, as the sheet has it. */
export const carriedSource = (sheet: SheetSpecInput, id: string, bases: readonly string[]): Promise<Source> => {
  const { poses = [] } = sheet;
  const entry = poses.find((one) => one.id === id);
  if (entry === undefined || isPin(entry)) throw new Error(`"${id}" is not carried by the sheet "${sheet.id}"`);
  return asanaSource(sheet, entry, { bases });
};
