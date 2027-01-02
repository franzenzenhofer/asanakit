import { z } from 'zod';
import { LANDMARK_IDS } from '../core/types.js';
import { exactlyOne, jsonRules, whenKey } from './json-rules.js';
import { LAST_AT_ZERO, SMALLEST_SIZE } from './numbers.js';
import type { Fault, Path } from './problem.js';
import {
  BEND_LIMITS, FACINGS, HINGE_LANDMARKS, RELATION_IDS, RELATION_LIMITS, type LimitKey, type RelationId, type RelationLimit,
} from './relations.js';
import { contradiction, strictMap } from './strict.js';

const landmark = z.enum(LANDMARK_IDS);
const pair = z.tuple([landmark, landmark]).meta({ uniqueItems: true });
const hinge = z.enum(HINGE_LANDMARKS);
const limit = z.number().min(SMALLEST_SIZE);

const LIMIT_KEYS: readonly LimitKey[] = ['within', 'atLeast'];

const relationSchema = strictMap({
  touch: pair.optional().describe('Two landmarks that are at most `within` apart.'),
  apart: pair.optional().describe('Two landmarks that are at least `atLeast` apart, which must be given.'),
  onFloor: landmark.optional().describe('A landmark at most `within` away from the floor.'),
  offFloor: landmark.optional().describe('A landmark at least `atLeast` above the floor.'),
  level: pair.optional().describe('Two landmarks whose heights differ by at most `within`.'),
  stacked: pair.optional().describe('The first landmark is above the second, and seen from above they are at most `within` apart.'),
  straight: hinge.optional().describe('A knee or elbow bent by at most `within` degrees.'),
  bent: hinge.optional().describe('A knee or elbow bent by at least `atLeast` degrees.'),
  twist: z.number().min(-180).max(180).optional()
    .describe('The shoulders are turned against the hips by at least so many degrees; positive to the figure\'s left.'),
  faces: z.enum(FACINGS).optional().describe('Where the front of the trunk looks: up when lying on the back, down when lying on the front.'),
  forward: pair.optional().describe('Seen from above, the way from the first landmark to the second is at most `within` degrees off the front of the figure.'),
  backward: pair.optional().describe('Seen from above, the way from the first landmark to the second is at most `within` degrees off its back.'),
  leftward: pair.optional().describe('Seen from above, the way from the first landmark to the second is at most `within` degrees off its left.'),
  rightward: pair.optional().describe('Seen from above, the way from the first landmark to the second is at most `within` degrees off its right.'),
  within: limit.optional().describe('The most that is allowed: statures, or degrees for `straight` and for the four ways.'),
  atLeast: limit.optional().describe('The least that is needed: statures, or degrees for `bent`.'),
});

type Entry = z.output<typeof relationSchema>;
type Report = (fault: Fault, path: Path) => void;

const relationsIn = (entry: Entry): RelationId[] => RELATION_IDS.filter((id) => entry[id] !== undefined);

/** An angle below one degree or a missing number: what the type of a limit cannot say, because it depends on the relation. */
const checkOwnLimit = (entry: Entry, { key, unit, usual }: RelationLimit, report: Report): void => {
  const value = entry[key];
  if (value === undefined) {
    if (usual === undefined) report({ code: 'missing', allowed: { what: 'number', whole: false, min: SMALLEST_SIZE } }, [key]);
    return;
  }
  const { min, max } = BEND_LIMITS;
  if (unit === 'degree' && (value < min || value > max)) {
    report({ code: 'out-of-range', received: value, allowed: { what: 'number', whole: false, min, max } }, [key]);
  }
};

const checkLimits = (entry: Entry, relation: RelationId, report: Report): void => {
  const own = RELATION_LIMITS[relation];
  for (const key of LIMIT_KEYS) {
    if (entry[key] !== undefined && key !== own?.key) {
      report({ code: 'limit-of-another', received: key, relation, ...(own === undefined ? {} : { limit: own.key }) }, [key]);
    }
  }
  if (own !== undefined) checkOwnLimit(entry, own, report);
};

/** Claims that are true or false for every figure say nothing about this one. */
const checkMeaning = (entry: Entry, relation: RelationId, report: Report): void => {
  const value = entry[relation];
  if (Array.isArray(value) && value[0] === value[1]) report({ code: 'landmark-twice', landmark: value[0] }, [relation]);
  if (typeof value === 'number' && Math.abs(value) <= LAST_AT_ZERO) report({ code: 'twist-of-zero' }, [relation]);
};

/** What stands beside a relation, as `checkLimits` asks for it. */
const limitsBeside = (relation: RelationId): Readonly<Record<string, unknown>> => {
  const own = RELATION_LIMITS[relation];
  const { min: minimum, max: maximum } = BEND_LIMITS;
  const limits = LIMIT_KEYS.flatMap((key): [string, unknown][] => {
    if (key !== own?.key) return [[key, false]];
    return own.unit === 'degree' ? [[key, { type: 'number', minimum, maximum }]] : [];
  });
  return { ...(own !== undefined && own.usual === undefined ? { required: [own.key] } : {}), properties: Object.fromEntries(limits) };
};

const JSON_RULES = jsonRules([
  exactlyOne(RELATION_IDS),
  ...RELATION_IDS.map((relation) => whenKey(relation, {}, limitsBeside(relation))),
  whenKey('twist', { type: 'number', minimum: -LAST_AT_ZERO, maximum: LAST_AT_ZERO }, { not: {} }),
]);

/** One entry of `expect`: exactly one relation, and beside it only the limit of that relation. */
export const expectationSchema = relationSchema.superRefine((entry, ctx) => {
  const report: Report = (fault, path) => ctx.addIssue(contradiction(fault, path));
  const relations = relationsIn(entry);
  const [relation] = relations;
  if (relation === undefined || relations.length > 1) {
    report({ code: 'not-one-relation', found: relations }, []);
    return;
  }
  checkLimits(entry, relation, report);
  checkMeaning(entry, relation, report);
}).meta({ ...JSON_RULES, id: 'expectation', description: 'Something that must be true of the solved figure: one relation, and its limit if it needs another one.' });

export type Expectation = z.output<typeof expectationSchema>;

/** The relation an entry is about. The schema lets no entry pass without one. */
export const relationOf = (entry: Expectation): RelationId => {
  const [relation] = relationsIn(entry);
  if (relation === undefined) throw new Error('an entry of "expect" names no relation');
  return relation;
};
