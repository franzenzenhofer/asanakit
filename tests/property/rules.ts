import type { RelationId } from '@franzenzenhofer/asanakit-engine';
import * as fc from 'fast-check';

/*
 * What the format asks for between two fields. The schema says most of it, in words that only judge a map and do not help to
 * make one, so it is here once more: `schema.test.ts` holds the two together. A map that breaks such a rule is mended
 * and not thrown away, or nearly every figure would be. When the format gets a new rule of this sort, its reader refuses
 * documents made here, and every law that reads one fails.
 */

export type Fields = Readonly<Record<string, unknown>>;
type Arbitraries = Readonly<Record<string, fc.Arbitrary<unknown>>>;

const isMap = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const without = (fields: Fields, keys: readonly string[]): Fields =>
  Object.fromEntries(Object.entries(fields).filter(([key]) => !keys.includes(key)));

/** Of several names for one thing only the first that is there may stay. */
const oneOf = (names: readonly string[]) => (fields: Fields): Fields =>
  without(fields, names.filter((name) => fields[name] !== undefined).slice(1));

/** A bone in `aim` is not in `joints`. In a variation `null` takes a bone away and says nothing about the other map. */
const boneOnce = (fields: Fields): Fields => {
  const { joints, aim } = fields;
  if (!isMap(joints) || !isMap(aim)) return fields;
  const twice = Object.keys(joints).filter((bone) => !bone.startsWith('x-') && joints[bone] !== null && (aim[bone] ?? null) !== null);
  return { ...fields, joints: without(joints, twice) };
};

/** A muscle is once in a list, whichever of its sides are meant. */
const musclesOnce = (fields: Fields): Fields => Object.fromEntries(Object.entries(fields).map(([key, list]) => {
  if (!Array.isArray(list)) return [key, list];
  const muscles = (list as readonly string[]).map((entry) => entry.replace(/[LR]$/, ''));
  return [key, (list as readonly string[]).filter((_entry, index) => muscles.indexOf(muscles[index] ?? '') === index)];
}));

/** Straight up and down there is no azimuth. */
const noAzimuthAtPole = (fields: Fields): Fields =>
  (Math.abs(Number(Number(fields['elevation'] ?? 0).toFixed(6))) >= 90 ? without(fields, ['azimuth']) : fields);

/** Only a review that says when and against what is one. */
const reviewed = (fields: Fields): Fields =>
  (fields['date'] === undefined || fields['reference'] === undefined ? { ...fields, status: 'draft' } : fields);

interface Listed {
  readonly sections?: readonly { readonly steps: readonly { readonly pose: string }[] }[];
  readonly poses?: readonly { readonly id: string }[];
}

/** Every pose is once in the list, and every step names one of them: which one hangs on the text it named before. */
const stepsNamePoses = (fields: Fields): Fields => {
  const { sections, poses = [] } = fields as Listed;
  const listed = poses.filter(({ id }, index) => poses.findIndex((other) => other.id === id) === index);
  const stepsOf = (steps: readonly { readonly pose: string }[]) =>
    steps.flatMap((step) => listed.slice(step.pose.length % (listed.length || 1)).slice(0, 1).map(({ id }) => ({ ...step, pose: id })));
  return {
    ...fields,
    ...(fields['poses'] === undefined ? {} : { poses: listed }),
    ...(sections === undefined ? {} : { sections: sections.map((section) => ({ ...section, steps: stepsOf(section.steps) })) }),
  };
};

/** The limit beside each relation, and whether it has to be there. A new relation does not compile until it is here. */
const LIMIT_OF: Readonly<Record<RelationId, { readonly key: 'within' | 'atLeast'; readonly isAngle?: true; readonly isNeeded?: true } | undefined>> = {
  touch: { key: 'within' }, apart: { key: 'atLeast', isNeeded: true }, onFloor: { key: 'within' }, offFloor: { key: 'atLeast' },
  level: { key: 'within' }, stacked: { key: 'within' }, straight: { key: 'within', isAngle: true }, bent: { key: 'atLeast', isAngle: true },
  twist: undefined, faces: undefined,
  forward: { key: 'within', isAngle: true }, backward: { key: 'within', isAngle: true },
  leftward: { key: 'within', isAngle: true }, rightward: { key: 'within', isAngle: true },
};

/** No claim about one landmark twice, and none of a twist of zero. */
const saysSomething = (value: unknown): boolean =>
  (Array.isArray(value) ? value[0] !== value[1] : typeof value !== 'number' || Number(value.toFixed(6)) !== 0);

const claimsOf = (fields: Arbitraries): fc.Arbitrary<Fields> => {
  const relations = Object.keys(LIMIT_OF) as RelationId[];
  const other = Object.keys(fields).find((key) => !(key in LIMIT_OF) && key !== 'within' && key !== 'atLeast');
  if (other !== undefined) throw new Error(`nothing here knows what "${other}" means in "expect"`);
  return fc.oneof(...relations.map((relation) => {
    const [value, limit] = [fields[relation] as fc.Arbitrary<unknown>, LIMIT_OF[relation]];
    const claim = { [relation]: value.filter(saysSomething) };
    if (limit === undefined) return fc.record(claim);
    const amount = limit.isAngle === true ? fc.integer({ min: 1, max: 180 }) : fields[limit.key] as fc.Arbitrary<unknown>;
    return fc.record({ ...claim, [limit.key]: amount }, { requiredKeys: [relation, ...(limit.isNeeded === true ? [limit.key] : [])] });
  }));
};

interface Rule {
  /** The map the rule is about: the one that has all of these fields. */
  readonly fields: readonly string[];
  readonly mend: (map: Fields) => Fields;
}

const RULES: readonly Rule[] = [
  { fields: ['flex', 'extend'], mend: oneOf(['flex', 'extend']) },
  { fields: ['abduct', 'adduct'], mend: oneOf(['abduct', 'adduct']) },
  { fields: ['twist', 'internalRotation'], mend: oneOf(['twist', 'internalRotation', 'externalRotation']) },
  { fields: ['joints', 'aim'], mend: boneOnce },
  { fields: ['engaged', 'stretched'], mend: musclesOnce },
  { fields: ['azimuth', 'elevation', 'twist'], mend: noAzimuthAtPole },
  { fields: ['status', 'date', 'reference'], mend: reviewed },
  { fields: ['count', 'seconds'], mend: oneOf(['count', 'seconds']) },
  { fields: ['sections', 'poses'], mend: stepsNamePoses },
];

/** Any map with these fields that keeps the rules of the format. */
export const mended = (fields: Arbitraries, required: readonly string[]): fc.Arbitrary<Fields> => {
  if ('touch' in fields) return claimsOf(fields);
  const rules = RULES.filter((rule) => rule.fields.every((field) => field in fields));
  const map = fc.record(fields, { requiredKeys: [...required], noNullPrototype: true });
  return rules.length === 0 ? map : map.map((value) => rules.reduce<Fields>((whole, { mend }) => mend(whole), value));
};
