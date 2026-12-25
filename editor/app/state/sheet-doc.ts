import { computed, signal } from '@preact/signals';
import {
  parseAuthoredSheet, sheetSchema, type PoseSpec, type SequenceSpec, type SheetSpec, type SheetSpecInput,
} from '@asanakit/format/index.js';
import { layoutSheet, type SheetLayout } from '@asanakit/render/sheet-layout.js';
import { renderSheetPages } from '@asanakit/render/sheet-page.js';
// The functions here have the names of the operations they call: they put the result into the signal.
import * as edit from '@asanakit/sheet/index.js';
import type { SavedPose, SavedSheet } from './collection.js';
import { poseNotes } from './pose-notes.js';
import { poseSources } from './pose-sources.js';
import { missingPoseLines } from './step-pose.js';

export const sheet = signal<SheetSpecInput>(edit.blankSheet());
/** The entry in "My sheets" this sheet belongs to; null until it is saved for the first time. */
export const sheetSavedAs = signal<string | null>(null);

export const patchSheet = (patch: Partial<SheetSpecInput>): void => {
  sheet.value = { ...sheet.value, ...patch };
};

export const addStep = (section: number, poseId: string): void => {
  sheet.value = edit.addStep(sheet.value, section, { pose: poseId });
};

/** Add a pose picked from the library or from "My poses": the step shows exactly that pose. */
export const addPose = (section: number, picked: PoseSpec, ownPoses: readonly SavedPose[]): void => {
  const placed = edit.placePose(sheet.value, picked, poseSources(ownPoses));
  sheet.value = edit.addStep(placed.sheet, section, { pose: placed.id });
};

/** Add a pose at the end of the sheet. One without sections, such as an uploaded one, gets its first. */
export const appendPose = (picked: PoseSpec, ownPoses: readonly SavedPose[]): void => {
  if ((sheet.value.sections ?? []).length === 0) addSection('Practice');
  addPose((sheet.value.sections ?? []).length - 1, picked, ownPoses);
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
 * import, shared link, sequence), whatever id it carries.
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

/** Open a sheet that was made elsewhere: a shared link, a file, a bundled sequence. */
export const importSheet = (value: SheetSpecInput, ownPoses: readonly SavedPose[]): void =>
  loadSheet(edit.pinLibraryPoses(value, poseSources(ownPoses)));

/** Start a sheet from a bundled sequence - "print the Ashtanga primary" in one tap. */
export const startFromSequence = (sequence: SequenceSpec, ownPoses: readonly SavedPose[]): void =>
  importSheet(edit.sheetFromSequence(sequence), ownPoses);

export interface SheetPreview {
  readonly spec?: SheetSpec;
  readonly layout?: SheetLayout;
  readonly pages: readonly string[];
  readonly errors: readonly string[];
  /** Worth knowing, but the pages are right. */
  readonly notes: readonly string[];
}

/** The pages exactly as they print, drawn from the same bundle that is saved and shared. */
export const buildPreview = (input: SheetSpecInput, ownPoses: readonly SavedPose[]): SheetPreview => {
  const result = sheetSchema.safeParse(input);
  if (!result.success) return { pages: [], errors: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`), notes: [] };
  try {
    const sources = poseSources(ownPoses);
    const missing = missingPoseLines(input, edit.poseFinder(input.poses, sources));
    if (missing.length > 0) return { spec: result.data, pages: [], errors: missing, notes: [] };
    const layout = layoutSheet(sheetSchema.parse(edit.bundleSheet(input, sources)), sources);
    return { spec: layout.sheet, layout, pages: renderSheetPages(layout), errors: [], notes: poseNotes(input, ownPoses) };
  } catch (error) {
    return { spec: result.data, pages: [], errors: [error instanceof Error ? error.message : String(error)], notes: [] };
  }
};

export const stepCount = computed(() => (sheet.value.sections ?? []).reduce((n, s) => n + s.steps.length, 0));
