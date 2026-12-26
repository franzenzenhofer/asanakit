import { contentHash, expandSheet, type SheetSpec } from '@franzenzenhofer/asanakit-engine';
import { checkedDocument } from './documents.js';
import { drawableSheet } from './drawable-sheet.js';
import type { FigureView } from './render.js';
import type { Source } from './work.js';

/** `empty`: the sheet has no steps. `missing`: nobody can draw the first step, such as when this device has not the drawing that the sheet means. */
export type SheetCover = FigureView | 'empty' | 'missing';

/** The sheet with nothing but its first step, so that a cover costs one asana and not all of them. */
const firstStepOnly = (sheet: SheetSpec): SheetSpec => {
  const sections = sheet.sections.filter(({ steps }) => steps.length > 0).slice(0, 1).map((section) => ({ ...section, steps: section.steps.slice(0, 1) }));
  const shown = new Set(sections.flatMap(({ steps }) => steps.map(({ pose }) => pose)));
  return { ...sheet, sections, poses: sheet.poses.filter(({ id }) => shown.has(id)) };
};

/** The first figure of a sheet, seen as the sheet shows it, on the side it starts with. For a sheet the store could read. */
export const sheetCover = async ({ text, bases = [] }: Source): Promise<SheetCover> => {
  const document = checkedDocument(text);
  if (document.kind !== 'sheet') throw new Error(`"${document.id}" is no sheet`);
  const drawable = await drawableSheet(firstStepOnly(document), bases);
  if ('fault' in drawable) return 'missing';
  const { print: { style } } = drawable.sheet;
  const [first] = expandSheet(drawable.sheet);
  return first === undefined ? 'empty' : { pose: first.pose, hash: await contentHash(first.pose), style };
};
