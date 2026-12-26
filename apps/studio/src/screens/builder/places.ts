/** Where the steps of a sheet stand. */
import type { SheetStep, StepPlace } from '../../engine/step-edits.js';
import type { WorkingDocuments } from '../../engine/work.js';

type Sheet = WorkingDocuments['sheet'];

/** The id of the asana at this place, if there is a step. */
export const poseAt = ({ sections = [] }: Sheet, { section, step }: StepPlace): string | undefined => sections[section]?.steps[step]?.pose;

export const isAt = (one: StepPlace) => (other: StepPlace): boolean => one.section === other.section && one.step === other.step;

/** Where these steps stand now. An edit gives a new sheet, but the steps it does not change are the same objects. */
export const placesOf = ({ sections = [] }: Sheet, wanted: ReadonlySet<SheetStep>): readonly StepPlace[] =>
  sections.flatMap(({ steps }, section) => steps.flatMap((step, index) => (wanted.has(step) ? [{ section, step: index }] : [])));

/** The index of the first section that is in `next` and was not in `before`. */
export const firstNewSection = ({ sections: before = [] }: Sheet, { sections: next = [] }: Sheet): number => next.findIndex((section) => !before.includes(section));

/** How many steps of a section stay when these leave it. */
export const stepsWithout = ({ sections = [] }: Sheet, section: number, leaving: readonly StepPlace[]): number =>
  (sections[section]?.steps ?? []).filter((_, step) => !leaving.some(isAt({ section, step }))).length;
