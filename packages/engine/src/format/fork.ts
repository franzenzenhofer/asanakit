import { applyVariation } from './apply-variation.js';
import type { CollectionSpecInput } from './collection.js';
import { contentHash } from './content-hash.js';
import { FormatError, problemOf } from './errors.js';
import type { ContentHash } from './hash.js';
import { withoutHistory } from './history.js';
import type { Origin } from './origin.js';
import type { PoseSpecInput } from './schema.js';
import type { SheetSpecInput } from './sheet.js';
import type { VariationSpec } from './variation.js';

/** What the trail takes from a document. In a variation `null` stands for nothing. */
interface Parent {
  readonly id: string;
  readonly name: string;
  readonly by?: string | null | undefined;
  readonly derivedFrom?: readonly Origin[] | null | undefined;
}

export const originOf = ({ id, name, by }: Parent, hash: ContentHash): Origin => ({ id, name, hash, ...(typeof by === 'string' ? { by } : {}) });

const copyOf = <Document extends Parent>(parent: Document, id: string, hash: ContentHash): Document => {
  if (id === parent.id) throw new Error(`a copy of "${id}" needs an id of its own`);
  return { ...withoutHistory(parent), id, derivedFrom: [originOf(parent, hash), ...(parent.derivedFrom ?? [])] };
};

/**
 * A copy with an id of its own that says what it was made from: section 10 of the spec. The trail names the parent by its
 * content hash, so what has no hash cannot be copied: a sheet has to carry every pose it uses or say its hash. The sheets
 * of a built library carry theirs.
 */
export const fork = async <Document extends PoseSpecInput | SheetSpecInput | CollectionSpecInput>(document: Document, newId: string): Promise<Document> =>
  copyOf(document, newId, await contentHash(document));

/**
 * The same for a variation, whose hash is the one of its whole pose. So it needs its base, and it asks for that and not for
 * the hash, so that nobody can put a wrong one into the trail. The copy may leave the library of its parent, and outside of
 * one a variation has to say which exact base it means: it always does.
 */
export const forkVariation = async (variation: VariationSpec, newId: string, base: PoseSpecInput): Promise<VariationSpec> => {
  const hash = await contentHash(applyVariation(base, variation));
  const [pinned, found] = [variation.extends.hash, await contentHash(base)];
  if (pinned !== undefined && pinned !== found) {
    throw new FormatError(variation.id, [problemOf({ code: 'base-changed', base: base.id, hash: pinned, found }, { path: ['extends', 'hash'] })]);
  }
  return copyOf({ ...variation, extends: { ...variation.extends, hash: found } }, newId, hash);
};
