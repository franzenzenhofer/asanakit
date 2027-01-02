import { carriedSource } from '../engine/step-asana.js';
import type { WorkingDocuments } from '../engine/work.js';
import type { Change } from '../store/change.js';

/**
 * "Save to my asanas": My work gets the asana as the sheet has it, under the same id. So from then on the sheet shows an asana of
 * My work, and a later change of that one finds the sheet.
 */
export const sheetCopyOf = async (sheet: WorkingDocuments['sheet'], id: string, bases: readonly string[]): Promise<Extract<Change, { readonly do: 'add' }>> =>
  ({ do: 'add', origin: 'made-here', ...await carriedSource(sheet, id, bases) });
