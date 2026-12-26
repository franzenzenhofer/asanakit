import { completeSheet, type SheetSpec, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import type { AsanaFinder } from './found-asanas.js';
import { figureCount, missingFigures, readSection, type Reader, type ReadSection } from './sheet-reading.js';

/** A sheet that is being built, as somebody sees it at this moment. */
export interface SheetDraft {
  /** All of them, also those without a step: somebody is about to fill them. */
  readonly sections: readonly ReadSection[];
  /** Of how many steps nothing can be drawn. */
  readonly missing: number;
  /** The sheet with every asana whole. Missing when one figure is: a page with a gap would be another practice. */
  readonly paper?: SheetSpec;
}

/** A state of the sheet with what was read of it. */
export interface ReadDraft {
  readonly document: SheetSpecInput;
  readonly draft: SheetDraft;
}

/** Whether a section of `next` that is still the same object reads as it did in `last`. */
const readsAlike = (next: SheetSpecInput, last: SheetSpecInput): boolean =>
  next.poses === last.poses && next.print === last.print && next.startSide === last.startSide;

/** What was read before is taken again, so that a letter in a name costs nothing for the sections it does not touch. */
const readAgain = (document: SheetSpecInput, reader: Reader, last: ReadDraft | undefined): ReadSection[] => {
  const before = last !== undefined && readsAlike(document, last.document) ? last : undefined;
  let next = 1;
  return reader.sheet.sections.map((section, index) => {
    const known = before?.document.sections?.[index] === document.sections?.[index] ? before?.draft.sections[index] : undefined;
    const isInPlace = known !== undefined && (known.steps[0]?.words.numbers[0] ?? next) === next;
    const read = isInPlace ? known : readSection(section, next, reader);
    next += figureCount(read);
    return read;
  });
};

/** Works at once, so that what is typed is on the screen in the same moment: the finder has learned the asanas before. `last` saves work. */
export const draftOf = (document: SheetSpecInput, finder: AsanaFinder, last?: ReadDraft): SheetDraft => {
  const sheet = completeSheet(document);
  const found = finder.known(document);
  const sections = readAgain(document, { sheet, found }, last);
  const missing = missingFigures({ sections });
  const poses = [...found].flatMap(([id, asana]) => ('pose' in asana ? [{ ...asana.pose, id }] : []));
  return { sections, missing, ...(missing === 0 ? { paper: { ...sheet, poses } } : {}) };
};
