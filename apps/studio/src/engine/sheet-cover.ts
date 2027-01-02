import { contentHash, expandSheet, type SheetSpec } from '@franzenzenhofer/asanakit-engine';
import { cardFigures } from './card-figures.js';
import { checkedDocument } from './documents.js';
import { drawableSheet } from './drawable-sheet.js';
import type { StyledView } from './render.js';
import type { Source } from './work.js';

/** `empty`: the sheet has no steps. `missing`: nobody can draw the first step, such as when this device has not the drawing that the sheet means. */
export type SheetCover = StyledView | 'empty' | 'missing';

type Steps = SheetSpec['sections'][number]['steps'];

/** The sheet with nothing but this step, so that a figure costs one asana and not all of them. */
const withOnly = (sheet: SheetSpec, step: Steps[number] | undefined): SheetSpec => ({
  ...sheet,
  sections: sheet.sections.filter(({ steps }) => step !== undefined && steps.includes(step)).map((section) => ({ ...section, steps: section.steps.filter((one) => one === step) })),
  poses: sheet.poses.filter(({ id }) => id === step?.pose),
});

const readSheet = (text: string): SheetSpec => {
  const document = checkedDocument(text);
  if (document.kind !== 'sheet') throw new Error(`"${document.id}" is no sheet`);
  return document;
};

const figureOf = async (sheet: SheetSpec, bases: readonly string[]): Promise<SheetCover> => {
  const drawable = await drawableSheet(sheet, bases);
  if ('fault' in drawable) return 'missing';
  const { print: { style } } = drawable.sheet;
  const [first] = expandSheet(drawable.sheet);
  return first === undefined ? 'empty' : { pose: first.pose, hash: await contentHash(first.pose), style };
};

const stepsOf = (sheet: SheetSpec): Steps => sheet.sections.flatMap(({ steps }) => steps);

/** The first figure of a sheet, seen as the sheet shows it, on the side it starts with. For a sheet the store could read. */
export const sheetCover = ({ text, bases = [] }: Source): Promise<SheetCover> => {
  const sheet = readSheet(text);
  return figureOf(withOnly(sheet, stepsOf(sheet)[0]), bases);
};

/** Different figures from all over a sheet, the ones that read best small. What this device cannot draw is not among them. */
export const sheetSample = async ({ text, bases = [] }: Source): Promise<readonly StyledView[]> => {
  const sheet = readSheet(text);
  const different = [...new Map(stepsOf(sheet).toReversed().map((step) => [step.pose, step])).values()].toReversed();
  const figures = await Promise.all(different.map((step) => figureOf(withOnly(sheet, step), bases)));
  return cardFigures(figures.filter((figure): figure is StyledView => typeof figure !== 'string'));
};
