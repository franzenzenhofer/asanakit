import { z } from 'zod';
import { dateSchema } from './date.js';
import { hashSchema } from './hash.js';
import { idSchema } from './id.js';
import { jsonRules, notTogether } from './json-rules.js';
import { nearestInDocument } from './nearest.js';
import { derivedFromSchema } from './origin.js';
import { cameraSchema, embeddedPoseSchema, heading, type EmbeddedPoseInput } from './schema.js';
import { contradiction, oneOfMaps, strictMap } from './strict.js';
import { filledTextSchema, textSchema } from './text.js';
import { embeddedVariationSchema, isVariation } from './variation.js';
import {
  BODY_SIDES, BREATHS, DEFAULT_START_SIDE, DEFAULT_STYLE_ID, ORIENTATIONS, PAPER_IDS, STEP_SIDES, STYLE_IDS,
} from './vocabulary.js';

/*
 * A sheet is the one document of a practice: its sections and steps, how it is printed, and every pose it uses.
 */

/** More figures than this in a row are too small to read on any paper. */
export const MAX_COLUMNS = 8;

const atLeastOne = z.number().int().min(1);

interface Duration {
  readonly count?: number | undefined;
  readonly seconds?: number | undefined;
}

const checkDuration = ({ count, seconds }: Duration, ctx: z.core.$RefinementCtx): void => {
  if (count !== undefined && seconds !== undefined) ctx.addIssue(contradiction({ code: 'count-and-seconds' }, ['seconds']));
};

const stepSchema = strictMap({
  pose: idSchema.describe('The id of a pose in the list `poses` of the sheet.'),
  label: textSchema.optional().describe('Printed in place of the name of the pose.'),
  breath: z.enum(BREATHS).optional(),
  // The reader does not fill this default in: beside `seconds` it would say something nobody wrote.
  count: atLeastOne.optional().meta({ default: 1, description: 'Breaths held. The default holds only without `seconds`.' }),
  seconds: atLeastOne.optional().describe('Time held, in place of `count`.'),
  side: z.enum(STEP_SIDES).default('none'),
  note: textSchema.optional(),
  camera: cameraSchema.optional().describe('Where this step is seen from, in place of the camera of the pose. Meant for the side the pose shows, and mirrored for the other one.'),
}).superRefine(checkDuration).meta(jsonRules([notTogether(['count', 'seconds'])]));

const sectionSchema = strictMap({
  name: textSchema,
  repeat: atLeastOne.default(1).describe('How often the section is practised. Its steps are drawn once.'),
  steps: z.array(stepSchema),
  derivedFrom: derivedFromSchema,
});

/** One field for both, so a count and a number of pages can never contradict each other. */
const columnsSchema = z.union([
  atLeastOne.max(MAX_COLUMNS),
  strictMap({ pages: atLeastOne.describe('The most pages the sheet may fill.') }),
]).describe('Figures in a row: a number, or as many as it takes to keep to a number of pages.');

const printSchema = strictMap({
  paper: z.enum(PAPER_IDS).default('a4'),
  orientation: z.enum(ORIENTATIONS).default('portrait'),
  columns: columnsSchema.default(4),
  style: z.enum(STYLE_IDS).default(DEFAULT_STYLE_ID),
  show: strictMap({
    sanskrit: z.boolean().default(true).describe('The Sanskrit name below the name.'),
    breath: z.boolean().default(true).describe('The sign for the breath of a step.'),
    numbers: z.boolean().default(true).describe('The number of a step.'),
    cues: z.boolean().default(false).describe('The cues of the pose.'),
    notes: z.boolean().default(true).describe('The note of a step.'),
    count: z.boolean().default(true).describe('How long a step is held: its breaths, when there are more than one, or its time.'),
    side: z.boolean().default(true).describe('The side of a step.'),
  }).prefault({}),
});

const pinSchema = strictMap({
  id: idSchema,
  hash: hashSchema.optional().describe('The exact content of the pose. Only a sheet of a library may leave it out.'),
});

/** A pose of a sheet: only named, carried whole, or carried as a variation of a base that is found like a pin. */
const poseEntrySchema = oneOfMaps([pinSchema, embeddedPoseSchema, embeddedVariationSchema]);

interface PoseList {
  readonly sections: readonly { readonly steps: readonly { readonly pose: string }[] }[];
  readonly poses: readonly { readonly id: string }[];
}

/** The steps and the list of poses must fit each other. */
const checkPoses = ({ sections, poses }: PoseList, ctx: z.core.$RefinementCtx): void => {
  const ids = new Set<string>();
  for (const [index, { id }] of poses.entries()) {
    if (ids.has(id)) ctx.addIssue(contradiction({ code: 'pose-twice', pose: id }, ['poses', index, 'id']));
    ids.add(id);
  }
  const near = nearestInDocument();
  const known = [...ids];
  for (const [section, { steps }] of sections.entries()) {
    for (const [step, { pose }] of steps.entries()) {
      if (ids.has(pose)) continue;
      const nearest = near(pose, known);
      ctx.addIssue(contradiction({ code: 'pose-not-in-sheet', received: pose, nearest }, ['sections', section, 'steps', step, 'pose']));
    }
  }
};

export const sheetSchema = strictMap({
  ...heading('sheet'),
  id: idSchema,
  name: filledTextSchema.describe('Printed at the top.'),
  description: textSchema.optional(),
  footer: textSchema.optional().describe('Printed at the bottom of every page, next to the page number.'),
  print: printSchema.prefault({}),
  startSide: z.enum(BODY_SIDES).default(DEFAULT_START_SIDE).describe('The side that comes first when a step has both.'),
  sections: z.array(sectionSchema).default([]),
  poses: z.array(poseEntrySchema).default([]).describe('Every pose the steps use.'),
  derivedFrom: derivedFromSchema,
  updated: dateSchema.optional().describe('Date of the last change.'),
  by: textSchema.optional().describe('Who made it.'),
}).superRefine(checkPoses);

export type SheetSpec = z.output<typeof sheetSchema>;
export type SheetSpecInput = z.input<typeof sheetSchema>;
export type SectionSpec = SheetSpec['sections'][number];
export type StepSpec = SectionSpec['steps'][number];

/** An entry of the list `poses` that names a pose and does not carry it. */
export type PosePin = z.output<typeof pinSchema>;

export type PoseEntryInput = NonNullable<SheetSpecInput['poses']>[number];

/** Whole poses and variations have a name; a pin has none. */
export const isPin = (entry: PoseEntryInput): entry is PosePin => !('name' in entry);

/** An entry that needs nothing from outside the sheet: neither a pin nor a variation. */
export const isWhole = (entry: PoseEntryInput): entry is EmbeddedPoseInput => !isPin(entry) && !isVariation(entry);

/** Every pose id a step of the sheet names, once each. */
export const usedPoseIds = ({ sections = [] }: Pick<SheetSpecInput, 'sections'>): string[] =>
  [...new Set(sections.flatMap(({ steps }) => steps.map(({ pose }) => pose)))];
