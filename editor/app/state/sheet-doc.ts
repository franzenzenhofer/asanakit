import { computed, signal } from '@preact/signals';
import {
  parseAuthoredSheet, sheetSchema, type PoseSpec, type SequenceSpec, type SheetSpec, type SheetSpecInput,
} from '@asanakit/format/index.js';
import { layoutSheet, type SheetLayout } from '@asanakit/render/sheet-layout.js';
import { renderSheetPages } from '@asanakit/render/sheet-page.js';
import { bundleSheet, pinLibraryPoses, placePose, poseNotes, poseResolver } from './bundle.js';
import type { SavedPose, SavedSheet } from './collection.js';
import { missingPoses } from './step-pose.js';

type SectionInput = NonNullable<SheetSpecInput['sections']>[number];
export type StepInput = SectionInput['steps'][number];

export const blankSheet = (): SheetSpecInput => ({
  asanakit: 2,
  id: 'my-sheet',
  name: 'My Practice Sheet',
  sections: [{ name: 'Practice', steps: [] }],
});

export const sheet = signal<SheetSpecInput>(blankSheet());
/** The entry in "My sheets" this sheet belongs to; null until it is saved for the first time. */
export const sheetSavedAs = signal<string | null>(null);

const withSections = (value: SheetSpecInput, sections: SectionInput[]): SheetSpecInput => ({ ...value, sections });

const sectionsOf = (value: SheetSpecInput): SectionInput[] => (value.sections ?? []).map((s) => ({ ...s, steps: [...s.steps] }));

export const patchSheet = (patch: Partial<SheetSpecInput>): void => {
  sheet.value = { ...sheet.value, ...patch };
};

export const addStep = (section: number, poseId: string): void => {
  const sections = sectionsOf(sheet.value);
  sections[section]?.steps.push({ pose: poseId });
  sheet.value = withSections(sheet.value, sections);
};

/** Add a pose picked from the library or from "My poses": the step shows exactly that pose. */
export const addPose = (section: number, picked: PoseSpec, ownPoses: readonly SavedPose[]): void => {
  const placed = placePose(sheet.value, picked, ownPoses);
  sheet.value = placed.sheet;
  addStep(section, placed.id);
};

export const patchStep = (section: number, index: number, patch: Partial<StepInput>): void => {
  const sections = sectionsOf(sheet.value);
  const step = sections[section]?.steps[index];
  if (step === undefined) return;
  sections[section]?.steps.splice(index, 1, { ...step, ...patch });
  sheet.value = withSections(sheet.value, sections);
};

export const removeStep = (section: number, index: number): void => {
  const sections = sectionsOf(sheet.value);
  sections[section]?.steps.splice(index, 1);
  sheet.value = withSections(sheet.value, sections);
};

export const moveStep = (section: number, index: number, delta: -1 | 1): void => {
  const sections = sectionsOf(sheet.value);
  const steps = sections[section]?.steps;
  if (steps === undefined) return;
  const target = index + delta;
  if (target < 0 || target >= steps.length) return;
  const [step] = steps.splice(index, 1);
  if (step !== undefined) steps.splice(target, 0, step);
  sheet.value = withSections(sheet.value, sections);
};

export const addSection = (name: string): void => {
  sheet.value = withSections(sheet.value, [...sectionsOf(sheet.value), { name, steps: [] }]);
};

export const renameSection = (index: number, name: string): void => {
  const sections = sectionsOf(sheet.value);
  const section = sections[index];
  if (section === undefined) return;
  sections[index] = { ...section, name };
  sheet.value = withSections(sheet.value, sections);
};

export const removeSection = (index: number): void => {
  const sections = sectionsOf(sheet.value);
  sections.splice(index, 1);
  sheet.value = withSections(sheet.value, sections);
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
  loadSheet(pinLibraryPoses(value, ownPoses));

/** Start a sheet from a bundled sequence - "print the Ashtanga primary" in one tap. */
export const sheetFromSequence = (sequence: SequenceSpec, ownPoses: readonly SavedPose[]): void => {
  importSheet({
    asanakit: 2,
    id: `${sequence.id}-sheet`,
    name: sequence.name,
    sections: sequence.sections.map((s) => ({ name: s.name, steps: s.steps.map((step) => ({ ...step })) })),
  }, ownPoses);
};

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
    const bundle = bundleSheet(input, ownPoses);
    const resolve = poseResolver(bundle.poses, ownPoses);
    const missing = missingPoses(input, resolve);
    if (missing.length > 0) return { spec: result.data, pages: [], errors: missing, notes: [] };
    const layout = layoutSheet(sheetSchema.parse(bundle), (id) => resolve(id)?.pose);
    return { spec: layout.sheet, layout, pages: renderSheetPages(layout), errors: [], notes: poseNotes(input, ownPoses) };
  } catch (error) {
    return { spec: result.data, pages: [], errors: [error instanceof Error ? error.message : String(error)], notes: [] };
  }
};

export const stepCount = computed(() => (sheet.value.sections ?? []).reduce((n, s) => n + s.steps.length, 0));
