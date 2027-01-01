import { z } from 'zod';
import { jsonRules, onceByPattern } from './json-rules.js';
import { MUSCLE_ENTRIES, muscleAndSide, type MuscleEntry } from './muscle-entry.js';
import { contradiction } from './strict.js';
import { MUSCLE_IDS, type MuscleId } from './vocabulary.js';

/** There is one way to say which sides of a muscle are meant, so a list has each muscle once. */
const checkOnce = (list: readonly MuscleEntry[], ctx: z.core.$RefinementCtx): void => {
  const known = new Map<MuscleId, MuscleEntry>();
  for (const [index, entry] of list.entries()) {
    const { muscle } = muscleAndSide(entry);
    const first = known.get(muscle);
    if (first === undefined) known.set(muscle, entry);
    else ctx.addIssue(contradiction({ code: 'muscle-twice', muscle, entry, first }, [index]));
  }
};

/** The muscles of a pose that do one thing. */
export const muscleListSchema = z.array(z.enum(MUSCLE_ENTRIES))
  .superRefine(checkOnce)
  .meta(jsonRules(MUSCLE_IDS.map((muscle) => onceByPattern(`^${muscle}[LR]?$`))));
