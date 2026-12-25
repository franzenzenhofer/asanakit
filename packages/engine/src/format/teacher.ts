import { z } from 'zod';
import { dateSchema } from './date.js';
import type { Fault } from './problem.js';
import { contradiction, strictMap } from './strict.js';
import { REVIEW_STATUSES } from './vocabulary.js';

/* What a teacher notes about where a pose comes from and who has checked it. */

/** Pages and plates are counted from 1. */
const counted = z.number().int().min(1);

export const referenceSchema = strictMap({
  book: z.string().min(1),
  page: counted.optional(),
  plate: counted.optional().describe('Number of the picture.'),
}).meta({ id: 'reference', description: 'A book that shows the posture.' });

/** A review nobody can repeat is none: it has to say when it was, and what the figure was compared with. */
const NEEDED_WHEN_REVIEWED = {
  date: { code: 'missing', allowed: { what: 'date' } },
  reference: { code: 'missing', allowed: { what: 'text', mayBeEmpty: true } },
} as const satisfies Record<string, Fault>;

export const reviewSchema = strictMap({
  status: z.enum(REVIEW_STATUSES),
  date: dateSchema.optional().describe('Must be given when the status is `reviewed`.'),
  reference: z.string().optional().describe('What the figure was compared with. Must be given when the status is `reviewed`.'),
}).superRefine((review, ctx) => {
  if (review.status !== 'reviewed') return;
  for (const key of ['date', 'reference'] as const) {
    if (review[key] === undefined) ctx.addIssue(contradiction(NEEDED_WHEN_REVIEWED[key], [key]));
  }
}).meta({ id: 'review', description: 'Who checked the figure against what.' });
