/** A sheet as somebody reads it from top to bottom: a figure with its words for every step. */
import {
  blankPose, carriedPoses, completePose, contentHash, expandSheet, isPin, isVariation, sidelessSteps, usedPoseIds, type PoseSpec, type SheetSpec, type StepSpec,
} from '@franzenzenhofer/asanakit-engine';
import { checkedDocument } from './documents.js';
import { drawableSheet, type DrawableSheet } from './drawable-sheet.js';
import { bundledLibrary, type HashedPose } from './library.js';
import type { FigureView } from './render.js';
import { stepWordsOf, type StepWords } from './step-words.js';
import type { Source } from './work.js';

/**
 * Why a step has no figure. `other-version`: the Library has this asana, but not the drawing that the sheet means.
 * `not-here`: this device has no such asana. `no-side`: the step asks for a side, and the asana does not say which one it shows.
 */
export type WhyMissing = 'other-version' | 'not-here' | 'no-side';

export interface ReadStep {
  readonly words: StepWords;
  readonly figure: Required<Pick<FigureView, 'hash'>> & FigureView | { readonly missing: WhyMissing };
  readonly sanskrit?: string;
  readonly cues: readonly string[];
}

export interface ReadSection {
  readonly name: string;
  readonly repeat: number;
  readonly steps: readonly ReadStep[];
}

export interface SheetReading {
  readonly name: string;
  readonly description?: string;
  /** The nearest sheet it was made from. */
  readonly from?: { readonly id: string; readonly name: string };
  /** Those that paper shows: one without steps is there when it has a name or rounds to say. None when the sheet has no step at all. */
  readonly sections: readonly ReadSection[];
  /** The sheet with every asana whole. Missing when one figure is: a page with a gap would be another practice. */
  readonly paper?: SheetSpec;
}

type Found = HashedPose | { readonly missing: WhyMissing };

type Fault = Extract<DrawableSheet, { readonly fault: unknown }>['fault'];

const isOtherVersion = (fault: Fault): boolean => fault.code === 'format' && fault.problems.some(({ code }) => code === 'pose-changed');

/** Asks for one asana alone, so that one that is missing does not take the others along. */
const findPose = async (sheet: SheetSpec, id: string, bases: readonly string[]): Promise<PoseSpec | { readonly missing: WhyMissing }> => {
  const step: StepSpec = { pose: id, side: 'none' };
  // A whole one can be the base of the asana that is asked for.
  const poses = sheet.poses.filter((entry) => entry.id === id || !(isPin(entry) || isVariation(entry)));
  const alone = { ...sheet, sections: [{ name: '', repeat: 1, steps: [step], derivedFrom: [] }], poses };
  const drawable = await drawableSheet(alone, bases);
  if ('fault' in drawable) return { missing: isOtherVersion(drawable.fault) ? 'other-version' : 'not-here' };
  return carriedPoses(drawable.sheet)(id) as PoseSpec;
};

const findPoses = async (sheet: SheetSpec, whole: DrawableSheet, bases: readonly string[]): Promise<ReadonlyMap<string, Found>> => {
  const carried = 'sheet' in whole ? carriedPoses(whole.sheet) : (): undefined => undefined;
  return new Map(await Promise.all(usedPoseIds(sheet).map(async (id): Promise<[string, Found]> => {
    const pose = carried(id) ?? await findPose(sheet, id, bases);
    return [id, 'missing' in pose ? pose : { pose, hash: await contentHash(pose) }];
  })));
};

/** What a missing asana is called: by its entry in the sheet, or by the one the Library has under this id. */
const nameOf = (sheet: SheetSpec, id: string): string => {
  const entry = sheet.poses.find((other) => other.id === id);
  return entry !== undefined && 'name' in entry ? entry.name : bundledLibrary().poses.get(id)?.name ?? id;
};

/** It is never drawn. The engine alone knows which figures a step has, and for that it needs an asana with a side. */
const standIn = (id: string, name: string): PoseSpec => completePose({ ...blankPose(), id, name, shows: 'right' });

interface Reader {
  readonly sheet: SheetSpec;
  readonly found: ReadonlyMap<string, Found>;
}

const figureOf = (step: StepSpec, { found }: Reader): Found => {
  const asana = found.get(step.pose) as Found;
  if ('missing' in asana) return asana;
  const isSideless = sidelessSteps([{ name: '', steps: [step] }], () => asana.pose).length > 0;
  return isSideless ? { missing: 'no-side' } : asana;
};

const readStep = (step: StepSpec, first: number, reader: Reader): ReadStep => {
  const { sheet, found } = reader;
  const { style } = sheet.print;
  const figure = figureOf(step, reader);
  const known = found.get(step.pose) as Found;
  const name = 'pose' in known ? known.pose.name : nameOf(sheet, step.pose);
  const pose = 'pose' in figure ? figure.pose : standIn(step.pose, name);
  const words = stepWordsOf(expandSheet({ ...sheet, sections: [{ name: '', repeat: 1, steps: [step], derivedFrom: [] }], poses: [pose] }), first);
  if ('missing' in figure) return { words, figure, cues: [] };
  const [side] = words.sides;
  const { sanskrit, cues } = pose;
  return {
    words, cues, ...(sanskrit === undefined ? {} : { sanskrit }),
    figure: { ...figure, style, ...(step.camera === undefined ? {} : { camera: step.camera }), ...(side === undefined ? {} : { side }) },
  };
};

/** Numbered through the whole sheet, as on paper. */
const readSections = (reader: Reader): ReadSection[] => {
  if (usedPoseIds(reader.sheet).length === 0) return [];
  let next = 1;
  return reader.sheet.sections.filter(({ name, repeat, steps }) => steps.length > 0 || name !== '' || repeat > 1).map(({ name, repeat, steps }) => ({
    name, repeat, steps: steps.map((step) => {
      const read = readStep(step, next, reader);
      next += read.words.numbers.length;
      return read;
    }),
  }));
};

/** For a sheet that the store or the library has checked. */
export const readSheet = async ({ text, bases = [] }: Source): Promise<SheetReading> => {
  const sheet = checkedDocument(text);
  if (sheet.kind !== 'sheet') throw new Error(`"${sheet.id}" is no sheet`);
  const whole = await drawableSheet(sheet, bases);
  const { name, description, derivedFrom: [parent] } = sheet;
  return {
    name,
    ...(description === undefined ? {} : { description }),
    ...(parent === undefined ? {} : { from: { id: parent.id, name: parent.name } }),
    sections: readSections({ sheet, found: await findPoses(sheet, whole, bases) }),
    ...('sheet' in whole ? { paper: whole.sheet } : {}),
  };
};
