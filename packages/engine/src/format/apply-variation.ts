import { isExtension, isMap } from './extensions.js';
import { contentOf } from './history.js';
import { poseSchema, type PoseSpecInput } from './schema.js';
import { requireWhole, type VariationSpec } from './variation.js';
import { writtenForm } from './written-form.js';

type Fields = Readonly<Record<string, unknown>>;

interface MergedMaps {
  readonly [key: string]: MergedMaps;
}

/** The maps that are merged key by key. Every other value, a list and a camera too, is replaced as a whole. */
const MERGED: MergedMaps = { figure: { root: {}, joints: {}, aim: {} }, muscles: {} };

const fieldsOf = (value: unknown): Fields => (isMap(value) ? value : {});

const merge = (base: Fields, own: Fields, merged: MergedMaps): Fields => {
  const given = Object.entries(own).filter(([, value]) => value !== undefined).map(([key, value]) => {
    const inner = merged[key];
    return [key, inner !== undefined && isMap(value) ? merge(fieldsOf(base[key]), value, inner) : value] as const;
  });
  // The value of an `x-` key is not ours, so `null` is a value there.
  return Object.fromEntries(Object.entries({ ...base, ...Object.fromEntries(given) }).filter(([key, value]) => value !== null || isExtension(key)));
};

/** The bones of the base that the variation does not give in the other of the two maps. Taking a bone away gives none. */
const notIn = (other: unknown, bones: unknown): Fields =>
  Object.fromEntries(Object.entries(fieldsOf(bones)).filter(([bone]) => (fieldsOf(other)[bone] ?? null) === null));

/**
 * The whole pose a variation means, as its author would have written it out: section 9 of the spec. Nothing of either
 * document is checked here, as in every edit of a pose; `completePose` does that with the result.
 */
export const applyVariation = (base: PoseSpecInput, variation: VariationSpec): PoseSpecInput => {
  requireWhole(base, 'a variation');
  const { extends: { id }, ...own } = variation;
  if (id !== base.id) throw new Error(`"${variation.id}" is a variation of "${id}", not of "${base.id}"`);
  const { figure, ...rest } = contentOf(base);
  const bones = {
    joints: notIn(variation.figure?.aim, figure?.joints),
    aim: notIn(variation.figure?.joints, figure?.aim),
  };
  return writtenForm(poseSchema, merge({ ...rest, figure: { ...figure, ...bones } }, own, MERGED)) as PoseSpecInput;
};
