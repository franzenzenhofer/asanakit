import { fieldsOf, MERGED, takenFrom, type Fields, type MergedMaps } from './apply-variation.js';
import { poseInOneSpelling } from './canonical.js';
import { poseSchema, type PoseSpecInput } from './schema.js';
import { requireWhole, variationSchema, type VariationSpec } from './variation.js';
import { writtenForm } from './written-form.js';

/** Both sides come from `poseInOneSpelling`, which fixes the order of the keys, so equal content is equal text. */
const isSame = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** What has to be said so that `merge` makes the pose out of the base, in the words of `written`, the pose as its author wrote it. */
const overrides = (base: Fields, pose: Fields, written: Fields, merged: MergedMaps): Fields => {
  const keys = [...new Set([...Object.keys(base), ...Object.keys(pose)])].filter((key) => !isSame(base[key], pose[key]));
  return Object.fromEntries(keys.map((key) => {
    if (pose[key] === undefined) return [key, null];
    const inner = merged[key];
    if (inner === undefined) return [key, written[key]];
    return [key, overrides(fieldsOf(base[key]), fieldsOf(pose[key]), fieldsOf(written[key]), inner)];
  }));
};

/**
 * The reverse of `applyVariation`: the smallest variation of the base that means this pose. Put together with the base it
 * has the content of the pose, the same `contentHash`. What only is spelled in another way, such as `shinL: { flex: 60 }`
 * for `shinL: 60`, is no change. A map that is gone as a whole is one `null`.
 *
 * Every whole pose can be said as a variation of any other. Its own id, its history and the keys of other programs are
 * never taken from a base, so the variation carries them.
 *
 * `extends` has no hash, because that cannot be had at once. Outside a library it needs one: `contentHash(base)`.
 */
export const extractVariation = (base: PoseSpecInput, pose: PoseSpecInput): VariationSpec => {
  requireWhole(base, 'a variation');
  requireWhole(pose, 'extracting a variation');
  const wanted = poseInOneSpelling(pose) as PoseSpecInput;
  const taken = poseInOneSpelling(takenFrom(base, wanted.figure) as PoseSpecInput);
  const changes = overrides(fieldsOf(taken), wanted, fieldsOf(writtenForm(poseSchema, pose)), MERGED);
  const { asanakit, kind, id, name } = pose;
  return writtenForm(variationSchema, { ...changes, asanakit, kind, id, name, extends: { id: base.id } }) as VariationSpec;
};
