/** Parts of one sheet in another one. All parts of a sheet are the whole of it, and so two sheets become one. */
import {
  blankSheet, FormatError, insertSections, parseAuthoredSheet, parsePose, type ChosenSection, type PoseSpec, type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { createFinder } from './found-asanas.js';
import { bundledLibrary } from './library.js';
import { draftOf } from './sheet-draft.js';
import type { ReadSection } from './sheet-reading.js';
import { siteVersions } from './versions.js';
import type { Source } from './work.js';

/** A sheet that something can be taken from. */
export interface OpenedParts {
  readonly sheet: SheetSpecInput;
  /** Of the variations in it. */
  readonly bases: readonly string[];
  /** All of them, each at the index it has in the sheet. */
  readonly sections: readonly ReadSection[];
}

/** For a sheet that was checked before. The drawings it was made with are fetched when the Library has newer ones. */
export const openParts = async ({ text, bases = [] }: Source, versions = siteVersions): Promise<OpenedParts> => {
  const sheet = parseAuthoredSheet(text);
  const finder = createFinder(versions);
  await finder.learn(sheet, bases);
  return { sheet, bases, sections: draftOf(sheet, finder).sections };
};

/** What is taken from where, and where it goes. */
export interface Taken {
  readonly from: Pick<OpenedParts, 'sheet' | 'bases'>;
  readonly parts: readonly ChosenSection[];
  /** The index that the first of the sections has afterwards. */
  readonly at: number;
}

export interface Insertion extends Taken {
  /** Of the variations that the sheet has already. */
  readonly bases: readonly string[];
}

/** Whether it says nothing yet but what every new sheet says. */
export const isUntouched = ({ sections = [] }: SheetSpecInput): boolean =>
  sections.length === 0 || JSON.stringify(sections) === JSON.stringify(blankSheet().sections);

/** The reason why nothing was inserted: an asana needs its drawing, because the sheet has another one with its id, and nobody has it. */
export const isMissingDrawing = (error: unknown): boolean => error instanceof FormatError;

/**
 * The parts keep everything they say, and each asana is drawn as it was, also where the two sheets mean different ones by one
 * id. In a sheet that nobody has begun they take the place of its empty section.
 */
export const insertParts = async (sheet: SheetSpecInput, { from, parts, at, bases }: Insertion, versions = siteVersions): Promise<SheetSpecInput> => {
  const { sections = [] } = sheet;
  const kept = isUntouched(sheet) ? [] : sections;
  const texts = [...new Set([...bases, ...from.bases])].map((text) => parsePose(text));
  const insert = (): Promise<SheetSpecInput> => {
    const atHand: readonly PoseSpec[] = [...texts, ...versions.poses(), ...bundledLibrary().poses.values()];
    return insertSections({ ...sheet, sections: kept }, from.sheet, parts, { at: Math.min(at, kept.length), atHand });
  };
  try {
    return await insert();
  } catch (error) {
    // Without a drawing that did not come before. The site may give it now.
    if (!isMissingDrawing(error)) throw error;
    await versions.bring(from.sheet);
    return insert();
  }
};
