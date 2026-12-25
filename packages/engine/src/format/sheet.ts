import { z } from 'zod';
import { POSE_FORMAT_VERSION, poseSchema, sectionSchema } from './schema.js';
import { strictMap } from './strict.js';
import { PAPER_IDS, STYLE_IDS } from './vocabulary.js';

const VERSION_MESSAGE = `Unsupported "asanakit" format version (expected ${POSE_FORMAT_VERSION}).`;

/**
 * A sheet is a printable document: practice content (the same step shape a
 * sequence uses) plus presentation. Sequences stay pure practice data; sheets
 * carry paper, density and what to print - and may embed user-authored poses.
 */
export const sheetSchema = strictMap({
  asanakit: z.literal(POSE_FORMAT_VERSION, VERSION_MESSAGE),
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id must be a lowercase kebab-case slug'),
  name: z.string().min(1),
  description: z.string().optional(),
  paper: z.enum(PAPER_IDS).default('a4'),
  orientation: z.enum(['portrait', 'landscape']).default('portrait'),
  columns: z.number().int().min(1).max(8).default(4),
  style: z.enum(STYLE_IDS).default('stick'),
  show: strictMap({
    sanskrit: z.boolean().default(true),
    breath: z.boolean().default(true),
    numbers: z.boolean().default(true),
    cues: z.boolean().default(false),
  }).prefault({}),
  header: z.string().optional().describe('Printed across the top of page 1; defaults to the sheet name.'),
  footer: z.string().optional().describe('Printed at the bottom of every page, next to the page number.'),
  sections: z.array(sectionSchema).default([]),
  poses: z.array(poseSchema).default([]).describe('Inline poses, resolved before the library.'),
});

export type SheetSpec = z.output<typeof sheetSchema>;
export type SheetSpecInput = z.input<typeof sheetSchema>;
