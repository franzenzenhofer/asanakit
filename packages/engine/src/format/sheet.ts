import { z } from 'zod';
import { idSchema } from './id.js';
import { derivedFromSchema } from './origin.js';
import { embeddedPoseSchema, heading, sectionSchema } from './schema.js';
import { strictMap } from './strict.js';
import { BODY_SIDES, DEFAULT_START_SIDE, DEFAULT_STYLE_ID, PAPER_IDS, STYLE_IDS } from './vocabulary.js';

/**
 * A sheet is a printable document: practice content (the same step shape a
 * sequence uses) plus presentation. Sequences stay pure practice data; sheets
 * carry paper, density and what to print - and may embed user-authored poses.
 */
export const sheetSchema = strictMap({
  ...heading('sheet'),
  id: idSchema,
  name: z.string().min(1),
  description: z.string().optional(),
  paper: z.enum(PAPER_IDS).default('a4'),
  orientation: z.enum(['portrait', 'landscape']).default('portrait'),
  columns: z.number().int().min(1).max(8).default(4),
  style: z.enum(STYLE_IDS).default(DEFAULT_STYLE_ID),
  show: strictMap({
    sanskrit: z.boolean().default(true),
    breath: z.boolean().default(true),
    numbers: z.boolean().default(true),
    cues: z.boolean().default(false),
  }).prefault({}),
  header: z.string().optional().describe('Printed across the top of page 1; defaults to the sheet name.'),
  footer: z.string().optional().describe('Printed at the bottom of every page, next to the page number.'),
  startSide: z.enum(BODY_SIDES).default(DEFAULT_START_SIDE).describe('The side that comes first when a step has both.'),
  sections: z.array(sectionSchema).default([]),
  poses: z.array(embeddedPoseSchema).default([]).describe('Inline poses, resolved before the library.'),
  derivedFrom: derivedFromSchema,
});

export type SheetSpec = z.output<typeof sheetSchema>;
export type SheetSpecInput = z.input<typeof sheetSchema>;

/** Every pose id a step of the sheet names, once each. */
export const usedPoseIds = ({ sections = [] }: Pick<SheetSpecInput, 'sections'>): string[] =>
  [...new Set(sections.flatMap(({ steps }) => steps.map(({ pose }) => pose)))];
