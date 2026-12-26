import type { SheetSpecInput } from '../format/index.js';

/*
 * Every edit of a sheet as a pure function: a sheet in, a new sheet out, the input untouched.
 *
 * An index that does not exist is an error. The caller names a step it has seen, so a wrong
 * index is a bug in the caller, and ignoring it would lose an edit in silence.
 *
 * The poses a sheet carries stay when the last step that shows them goes. The copy in the
 * sheet may be the only one there is, and removing a step says nothing about its pose:
 * picked again, it comes back under the same id (`placePose`). That one also puts the pose
 * of a new step into the list: a sheet whose step names a pose that is not there cannot be read.
 */

export type SheetSection = NonNullable<SheetSpecInput['sections']>[number];
export type SheetStep = SheetSection['steps'][number];

/** Where a step stands. Both numbers are indexes, counted from 0. */
export interface StepPlace {
  readonly section: number;
  readonly step: number;
}

export const sectionsOf = (sheet: SheetSpecInput): readonly SheetSection[] => sheet.sections ?? [];

export const itemAt = <T>(list: readonly T[], index: number, what: string): T => {
  const item = list[index];
  if (item === undefined) throw new RangeError(`There is no ${what} at index ${index}: there are ${list.length}.`);
  return item;
};

export const inserted = <T>(list: readonly T[], index: number, items: readonly T[], what: string): T[] => {
  if (!Number.isInteger(index) || index < 0 || index > list.length) {
    throw new RangeError(`A ${what} cannot go to index ${index}: there are ${list.length}.`);
  }
  return [...list.slice(0, index), ...items, ...list.slice(index)];
};

const without = <T>(list: readonly T[], index: number, what: string): T[] => {
  itemAt(list, index, what);
  return list.filter((_, i) => i !== index);
};

const replaced = <T>(list: readonly T[], index: number, item: T, what: string): T[] => {
  itemAt(list, index, what);
  return list.map((old, i) => (i === index ? item : old));
};

export const sectionAt = (sheet: SheetSpecInput, index: number): SheetSection => itemAt(sectionsOf(sheet), index, 'section');

export const stepsIn = (section: number): string => `step in section ${section}`;

const withSections = (sheet: SheetSpecInput, sections: SheetSection[]): SheetSpecInput => ({ ...sheet, sections });

const withSection = (sheet: SheetSpecInput, index: number, section: SheetSection): SheetSpecInput =>
  withSections(sheet, replaced(sectionsOf(sheet), index, section, 'section'));

const withSteps = (sheet: SheetSpecInput, section: number, steps: SheetStep[]): SheetSpecInput =>
  withSection(sheet, section, { ...sectionAt(sheet, section), steps });

export const stepAt = (sheet: SheetSpecInput, { section, step }: StepPlace): SheetStep =>
  itemAt(sectionAt(sheet, section).steps, step, stepsIn(section));

/** Without an index the step goes to the end of the section. */
export const addStep = (
  sheet: SheetSpecInput, section: number, step: SheetStep, index = sectionAt(sheet, section).steps.length,
): SheetSpecInput => withSteps(sheet, section, inserted(sectionAt(sheet, section).steps, index, [step], stepsIn(section)));

export const replaceStep = (sheet: SheetSpecInput, place: StepPlace, step: SheetStep): SheetSpecInput =>
  withSteps(sheet, place.section, replaced(sectionAt(sheet, place.section).steps, place.step, step, stepsIn(place.section)));

export const removeStep = (sheet: SheetSpecInput, { section, step }: StepPlace): SheetSpecInput =>
  withSteps(sheet, section, without(sectionAt(sheet, section).steps, step, stepsIn(section)));

/** The copy stands right after the step it was made from. */
export const duplicateStep = (sheet: SheetSpecInput, place: StepPlace): SheetSpecInput =>
  addStep(sheet, place.section, stepAt(sheet, place), place.step + 1);

/** `to` is the place the step has afterwards, in its own section or in another one. */
export const moveStep = (sheet: SheetSpecInput, from: StepPlace, to: StepPlace): SheetSpecInput => {
  const step = stepAt(sheet, from);
  if (from.section === to.section && from.step === to.step) return sheet;
  return addStep(removeStep(sheet, from), to.section, step, to.step);
};

/**
 * Where a step goes when it is moved by one: past its neighbour, or over the border into the
 * section beside it. Nothing for the first step of a sheet going up and the last going down.
 */
export const placeBeside = (sheet: SheetSpecInput, from: StepPlace, direction: 'up' | 'down'): StepPlace | undefined => {
  stepAt(sheet, from);
  const step = from.step + (direction === 'up' ? -1 : 1);
  if (step >= 0 && step < sectionAt(sheet, from.section).steps.length) return { ...from, step };
  const section = from.section + (direction === 'up' ? -1 : 1);
  const beside = sectionsOf(sheet)[section];
  if (beside === undefined) return undefined;
  return { section, step: direction === 'up' ? beside.steps.length : 0 };
};

/** Without an index the section goes to the end of the sheet. */
export const addSection = (sheet: SheetSpecInput, name: string, index = sectionsOf(sheet).length): SheetSpecInput =>
  withSections(sheet, inserted(sectionsOf(sheet), index, [{ name, steps: [] }], 'section'));

export const renameSection = (sheet: SheetSpecInput, index: number, name: string): SheetSpecInput =>
  withSection(sheet, index, { ...sectionAt(sheet, index), name });

/** `repeat` counts the rounds: 1 is once through. */
export const repeatSection = (sheet: SheetSpecInput, index: number, repeat: number): SheetSpecInput =>
  withSection(sheet, index, { ...sectionAt(sheet, index), repeat });

/** `to` is the index the section has afterwards. */
export const moveSection = (sheet: SheetSpecInput, from: number, to: number): SheetSpecInput => {
  const section = sectionAt(sheet, from);
  if (from === to) return sheet;
  return withSections(sheet, inserted(without(sectionsOf(sheet), from, 'section'), to, [section], 'section'));
};

/**
 * Removes the section with its steps. The last one can go too: a sheet without sections is
 * valid in the format, and putting an empty one in its place would need a name that nobody chose.
 */
export const removeSection = (sheet: SheetSpecInput, index: number): SheetSpecInput =>
  withSections(sheet, without(sectionsOf(sheet), index, 'section'));
