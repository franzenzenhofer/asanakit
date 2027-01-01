/** What a change of an asana inside a sheet touches: the step that was tapped, and nothing that anybody else has. */
import { alsoAt, asanaSource, carriedSource, entryAt, isOnlyHere, type AtHand } from '../engine/step-asana.js';
import type { StepPlace } from '../engine/step-edits.js';
import { readWork, type Work, type WorkingDocuments } from '../engine/work.js';
import type { Change } from '../store/change.js';
import { newVariation } from './copy.js';

type Sheet = WorkingDocuments['sheet'];

export interface Scope {
  /** The asana that is changed from here on. */
  readonly work: Work<'pose'>;
  /** The other steps that show the same one. They keep it until the teacher says otherwise. */
  readonly others: readonly StepPlace[];
}

interface Around extends AtHand {
  /** The ids of the asanas in My work. */
  readonly kept: ReadonlySet<string>;
}

/** An asana that lives at this step alone is changed itself. Of any other one it is a copy, so whoever else shows it keeps what they have. */
export const scopeAt = async (sheet: Sheet, place: StepPlace, { kept, ...atHand }: Around): Promise<Scope> => {
  const entry = entryAt(sheet, place);
  const others = alsoAt(sheet, place);
  const work = await readWork('pose', await asanaSource(sheet, entry, atHand));
  return { others, work: isOnlyHere(entry, kept) && others.length === 0 ? work : await newVariation(work) };
};

/**
 * "Save to my asanas": My work gets the asana as the sheet has it, under the same id. So from then on the sheet shows an asana of
 * My work, and a later change of that one finds the sheet.
 */
export const sheetCopyOf = async (sheet: Sheet, id: string, bases: readonly string[]): Promise<Extract<Change, { readonly do: 'add' }>> =>
  ({ do: 'add', origin: 'made-here', ...await carriedSource(sheet, id, bases) });
