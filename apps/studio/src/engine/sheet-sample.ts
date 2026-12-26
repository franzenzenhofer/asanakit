import { completeSheet, expandSheet, type SearchablePose, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from './library.js';
import type { StyledView } from './render.js';

/** A bundled sheet as the index shows it, and what a search finds it by. */
export interface ListedSheet extends SearchablePose {
  /** The first figures, as the sheet shows them. */
  readonly sample: readonly StyledView[];
  readonly steps: number;
}

/** They fit beside each other on the narrowest phone. */
const MOST_FIGURES = 4;

const listSheet = (sheet: SheetSpecInput): ListedSheet => {
  const { poses } = bundledLibrary();
  const written = completeSheet(sheet);
  // An asana that the library lacks is left out here, and `expandSheet` refuses a sheet that names it.
  const whole = { ...written, poses: written.poses.map((entry) => poses.get(entry.id)).filter((pose) => pose !== undefined) };
  const { id, name, sections, print: { style } } = written;
  return {
    id, name, aliases: [], tags: [],
    sample: expandSheet(whole).slice(0, MOST_FIGURES).map(({ pose }) => ({ pose, style })),
    steps: sections.reduce((sum, { steps }) => sum + steps.length, 0),
  };
};

let listed: readonly ListedSheet[] | undefined;

/** The same objects every time: a figure without a hash is drawn again when its pose is another object, and names are folded once. */
export const listedSheets = (): readonly ListedSheet[] => (listed ??= [...bundledLibrary().sheets.values()].map(listSheet));
