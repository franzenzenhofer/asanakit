/** One step of a sheet, opened by its place: the asana as the sheet shows it, and as it can be saved. */
import { parseAuthoredSheet } from '@franzenzenhofer/asanakit-engine';
import type { ReadStep, SheetReading } from './sheet-reading.js';
import { asanaSource, entryAt } from './step-asana.js';
import type { StepPlace } from './step-edits.js';
import type { Source } from './work.js';

export interface OpenStep {
  /** With the side, the camera and the style that the sheet gives it. */
  readonly step: ReadStep;
  /** The asana as a text of its own. Missing when the step has no figure. */
  readonly source?: Source;
}

/** Undefined when the sheet has no step there: an address can be older than the sheet. */
export const openStep = async ({ text, bases = [] }: Source, { sections }: SheetReading, place: StepPlace): Promise<OpenStep | undefined> => {
  const step = sections.find(({ at }) => at === place.section)?.steps[place.step];
  if (step === undefined) return undefined;
  if ('missing' in step.figure) return { step };
  const sheet = parseAuthoredSheet(text);
  return { step, source: await asanaSource(sheet, entryAt(sheet, place), { pose: step.figure.pose, bases }) };
};
