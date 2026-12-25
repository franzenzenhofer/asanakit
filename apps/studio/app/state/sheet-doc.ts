import { computed, signal } from '@preact/signals';
import {
  carriedPoses, completeSheet, layoutSheet, parseAuthoredSheet, renderSheetPages, resolveSheet, type PoseSpec,
  type SheetLayout, type SheetSpec, type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
// The functions here have the names of the operations they call: they put the result into the signal.
import * as edit from '@franzenzenhofer/asanakit-engine';
import { checked } from './checked.js';
import type { SavedPose, SavedSheet } from './collection.js';
import { library } from './library.js';
import { poseNotes } from './pose-notes.js';
import { sidelessLines } from './step-pose.js';

/**
 * The sheet being worked on. It carries every pose its steps name, whole, so no later edit or deletion of an own pose
 * and no new version of the library can change it.
 */
export const sheet = signal<SheetSpecInput>(edit.blankSheet());
/** The entry in "My sheets" this sheet belongs to; null until it is saved for the first time. */
export const sheetSavedAs = signal<string | null>(null);

export const patchSheet = (patch: Partial<SheetSpecInput>): void => {
  sheet.value = { ...sheet.value, ...patch };
};

export const patchPrint = (patch: SheetSpecInput['print']): void => patchSheet({ print: { ...sheet.value.print, ...patch } });

/** Add a pose picked from the library or from "My poses": the step shows exactly that pose. */
export const addPose = (section: number, picked: PoseSpec): void => {
  const placed = edit.placePose(sheet.value, picked);
  sheet.value = edit.addStep(placed.sheet, section, { pose: placed.id });
};

/** Add a pose at the end of the sheet. One without sections, such as an uploaded one, gets its first. */
export const appendPose = (picked: PoseSpec): void => {
  if ((sheet.value.sections ?? []).length === 0) addSection('Practice');
  addPose((sheet.value.sections ?? []).length - 1, picked);
};

export const patchStep = (place: edit.StepPlace, patch: Partial<edit.SheetStep>): void => {
  sheet.value = edit.replaceStep(sheet.value, place, { ...edit.stepAt(sheet.value, place), ...patch });
};

export const duplicateStep = (place: edit.StepPlace): void => {
  sheet.value = edit.duplicateStep(sheet.value, place);
};

export const removeStep = (place: edit.StepPlace): void => {
  sheet.value = edit.removeStep(sheet.value, place);
};

export const moveStep = (from: edit.StepPlace, to: edit.StepPlace): void => {
  sheet.value = edit.moveStep(sheet.value, from, to);
};

export const addSection = (name: string): void => {
  sheet.value = edit.addSection(sheet.value, name);
};

export const renameSection = (index: number, name: string): void => {
  sheet.value = edit.renameSection(sheet.value, index, name);
};

export const removeSection = (index: number): void => {
  sheet.value = edit.removeSection(sheet.value, index);
};

/**
 * Replace the sheet wholesale. Without `savedAs` it is a new document (blank,
 * import, shared link, library), whatever id it carries.
 */
export const loadSheet = (value: SheetSpecInput, savedAs: string | null = null): void => {
  sheet.value = value;
  sheetSavedAs.value = savedAs;
};

/**
 * Open one of the teacher's own sheets: saving updates that entry. The list keeps sheets as
 * JSON, which is YAML too, so this one is read like every other sheet that comes in.
 */
export const openSavedSheet = (saved: SavedSheet): void =>
  loadSheet(parseAuthoredSheet(JSON.stringify(saved.spec), saved.id), saved.id);

/** Open a sheet that was made elsewhere, a shared link or a file. What it only names comes from the library, or is an error. */
export const importSheet = async (value: SheetSpecInput): Promise<void> =>
  loadSheet((await resolveSheet(value, library())).sheet);

/**
 * Start a sheet from one of the library - "print the Ashtanga primary" in one tap. The description stays behind: a page
 * prints it on one line, and those of the library are longer than the paper is wide.
 */
export const startFromSheet = (value: SheetSpec): void =>
  loadSheet({ ...value, id: `${value.id}-sheet`, description: undefined });

export interface SheetPreview {
  readonly spec?: SheetSpec;
  readonly layout?: SheetLayout;
  readonly pages: readonly string[];
  readonly errors: readonly string[];
  /** Worth knowing, but the pages are right. */
  readonly notes: readonly string[];
}

/** The pages exactly as they print, drawn from the same poses that are saved and shared. */
export const buildPreview = (input: SheetSpecInput, ownPoses: readonly SavedPose[]): SheetPreview => {
  const { spec, errors } = checked(() => completeSheet(input));
  if (spec === undefined) return { pages: [], errors, notes: [] };
  try {
    const sideless = sidelessLines(input, carriedPoses(input));
    if (sideless.length > 0) return { spec, pages: [], errors: sideless, notes: [] };
    const layout = layoutSheet(spec);
    return { spec: layout.sheet, layout, pages: renderSheetPages(layout), errors: [], notes: poseNotes(input, ownPoses) };
  } catch (error) {
    return { spec, pages: [], errors: [error instanceof Error ? error.message : String(error)], notes: [] };
  }
};

export const stepCount = computed(() => (sheet.value.sections ?? []).reduce((n, s) => n + s.steps.length, 0));
